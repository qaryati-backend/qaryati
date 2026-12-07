import { db } from '../src/prisma/db.ts';
import { GOVERNORATE_NAMES } from '../src/governorates/governorates.reference.ts';
import { readFile } from 'node:fs/promises';

const geoUrl =
  'https://orthophotos.geomolg.ps/adaptor/rest/services/Communities_06/MapServer/1';
const normalize = (name: string | null) =>
  (name ?? '').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
const clean = (value: string | null) => value?.trim() || '';
const code = (value: string | null) =>
  /^\d{1,6}$/.test(clean(value)) ? clean(value).padStart(6, '0') : '';

type Community = {
  Ref_C_PCBS: string | null;
  Ref_C_MOLG: string | null;
  CommunityName_Arabic: string | null;
  GovernorateName_Arabic: string | null;
  CommunityCategory_Arabic: string | null;
  MOLG_Arabic: string | null;
  Belongs_to: string | null;
};

async function loadGeoMolg() {
  const params = new URLSearchParams({
    where: '1=1',
    outFields:
      'Ref_C_PCBS,Ref_C_MOLG,CommunityName_Arabic,GovernorateName_Arabic,CommunityCategory_Arabic,MOLG_Arabic,Belongs_to',
    returnGeometry: 'false',
    f: 'json',
  });
  const response = await fetch(`${geoUrl}/query?${params}`, {
    signal: AbortSignal.timeout(20000),
  });
  const data = (await response.json()) as {
    features?: { attributes: Community }[];
    exceededTransferLimit?: boolean;
  };
  if (!response.ok || !data.features?.length || data.exceededTransferLimit)
    throw new Error('Incomplete GeoMOLG communities response');

  return data.features.map(({ attributes }) => attributes);
}

type CecDirectory = {
  url: string;
  sha256: string;
  sheet: string;
  referenceYear: number;
  entries: [string, string, string, string, string, string, number][];
};

try {
  const args = process.argv.slice(2);
  if (args.some((arg) => !['--cec', '--apply'].includes(arg)))
    throw new Error('Use --cec for the CEC directory and --apply to write');
  const apply = args.includes('--apply');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');

  const directory = args.includes('--cec')
    ? (JSON.parse(
        await readFile(
          new URL('../data/village-authorities.cec-2025.json', import.meta.url),
          'utf8',
        ),
      ) as CecDirectory)
    : null;
  const cecByCode = Map.groupBy(directory?.entries ?? [], (row) => row[0]);
  const url = directory?.url ?? geoUrl;
  const title = directory
    ? 'CEC Electoral Districts Manual for Local Authorities 2025'
    : 'GeoMOLG Local Authorities';
  const provider = directory
    ? 'CEC_LOCAL_AUTHORITY'
    : 'GEOMOLG_LOCAL_AUTHORITY';
  const rows = directory ? [] : await loadGeoMolg();
  const byPcbs = Map.groupBy(rows, (row) => code(row.Ref_C_PCBS));
  const authorityRows = rows.filter(
    (row) =>
      clean(row.MOLG_Arabic) === 'هيئة محلية' &&
      ['بلدية', 'مجلس'].includes(clean(row.CommunityCategory_Arabic)),
  );
  const byAuthorityName = Map.groupBy(authorityRows, (row) =>
    normalize(row.CommunityName_Arabic),
  );
  const checkedAt = new Date().toISOString();
  const report = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710021)`
          .affectedCount()
          .build(),
      );
    const villages = await tx.orm.public.Village.where({ deletedAt: null })
      .orderBy((v) => v.id.asc())
      .all();
    const refs = new Map(
      (
        await tx.orm.public.VillageReference.where({
          provider: 'PCBS_LOCALITY',
        }).all()
      ).map((ref) => [ref.villageId, ref]),
    );
    let sourceId: number | undefined;
    const results = [];
    for (const village of villages) {
      const id = village.id;
      const result = { id, name: village.nameAr };
      if (village.localAuthority !== null) {
        results.push({
          ...result,
          status: 'preserved',
          value: village.localAuthority,
        });
        continue;
      }
      const ref = refs.get(id);
      const pcbsCode = code(ref?.externalCode ?? null);
      const governorate = GOVERNORATE_NAMES.find(
        (entry) => entry.code === pcbsCode.slice(0, 2),
      );
      const governorateNames = new Set(
        governorate
          ? [governorate.nameAr, ...governorate.aliasesAr].map(normalize)
          : [],
      );
      const candidates = pcbsCode
        ? byPcbs
            .get(pcbsCode)
            ?.filter(
              (row) =>
                normalize(row.CommunityName_Arabic) ===
                  normalize(village.nameAr) &&
                governorateNames.has(normalize(row.GovernorateName_Arabic)),
            )
        : undefined;
      const community = candidates?.length === 1 ? candidates[0] : undefined;
      const namedParent = clean(community?.Belongs_to ?? null);
      const parents =
        community &&
        clean(community.MOLG_Arabic) === 'ليست هيئة محلية' &&
        namedParent &&
        namedParent !== '<Null>'
          ? byAuthorityName
              .get(normalize(namedParent))
              ?.filter(
                (row) =>
                  normalize(row.GovernorateName_Arabic) ===
                  normalize(community.GovernorateName_Arabic),
              )
          : undefined;
      const authority =
        community && authorityRows.includes(community)
          ? community
          : parents?.length === 1
            ? parents[0]
            : undefined;
      const cecRows = cecByCode.get(pcbsCode);
      const cec =
        cecRows?.length === 1 &&
        normalize(cecRows[0][1]) === normalize(village.nameAr)
          ? cecRows[0]
          : undefined;
      let value: string;
      let evidence;
      if (directory && cec) {
        const [
          ,
          communityName,
          authorityName,
          category,
          authorityCode,
          district,
          row,
        ] = cec;
        value = `${category.startsWith('مجلس بلدي') ? 'بلدية' : 'مجلس قروي'} ${authorityName}`;
        evidence = {
          checkedAt,
          communityName,
          authorityName,
          category,
          authorityCode,
          district,
          row,
          sheet: directory.sheet,
          sha256: directory.sha256,
        };
      } else if (community && authority) {
        const category = clean(authority.CommunityCategory_Arabic);
        value = `${category === 'مجلس' ? 'مجلس قروي' : category} ${clean(authority.CommunityName_Arabic)}`;
        evidence = {
          checkedAt,
          communityCode: community.Ref_C_MOLG,
          authorityCode: authority.Ref_C_MOLG,
          authorityName: authority.CommunityName_Arabic,
          category,
          affiliation: authority === community ? null : namedParent,
        };
      } else {
        results.push({
          ...result,
          status: community ? 'unverified-authority' : 'unverified-community',
        });
        continue;
      }
      if (!ref) throw new Error(`Missing PCBS reference for village ${id}`);
      if (actor) {
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
        const current = await tx.orm.public.Village.first({
          id,
          deletedAt: null,
        });
        if (
          !current ||
          current.version !== village.version ||
          current.localAuthority !== null
        )
          throw new Error(`Village ${id} changed during import; rerun`);
        if (sourceId === undefined) {
          const existing = await tx.orm.public.Source.where({
            url,
            title,
          })
            .orderBy((source) => source.id.asc())
            .first();
          const source =
            existing ??
            (await tx.orm.public.Source.create({
              url,
              title,
              publisher: directory
                ? 'Central Elections Commission – Palestine'
                : 'Palestinian Ministry of Local Government',
              referenceText: directory
                ? 'Named local authorities and affiliated communities, 2025 directory.'
                : 'Local authority status and named affiliation from the GeoMOLG Communities layer.',
            }));
          sourceId = source.id;
          if (!existing)
            await tx.orm.public.AuditLog.create({
              actorId: actor.id,
              action: 'CREATE',
              entityType: 'Source',
              entityId: sourceId,
              after: source,
            });
        }
        if (
          !(await tx.orm.public.VillageReference.first({
            villageId: id,
            provider,
          }))
        )
          await tx.orm.public.VillageReference.create({
            villageId: id,
            provider,
            externalCode: ref.externalCode,
            sourceId,
            sourceType: ref.sourceType,
            referenceYear:
              directory?.referenceYear ?? Number(checkedAt.slice(0, 4)),
            importedById: actor.id,
            evidence,
          });
        await tx.orm.public.Village.where({ id }).updateAll({
          localAuthority: value,
          version: current.version + 1,
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'UPDATE',
          entityType: 'Village',
          entityId: id,
          before: { localAuthority: null, version: current.version },
          after: {
            localAuthority: value,
            version: current.version + 1,
            sourceId,
            evidence,
          },
        });
      }
      results.push({ ...result, status: apply ? 'updated' : 'planned', value });
    }
    return results;
  });
  console.log(JSON.stringify({ villages: report }));
} finally {
  await db.close();
}
