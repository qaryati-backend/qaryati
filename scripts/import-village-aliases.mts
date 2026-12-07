import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';

const geomolg =
  'https://orthophotos.geomolg.ps/adaptor/rest/services/Communities_06/MapServer/1';
const abud =
  'https://www.travelpalestine.ps/en/Site/29/Dormition-of-the-Theotokos-Church---Al-Aboudieh';
const ocha =
  'https://www.ochaopt.org/sites/default/files/WestBank_Barrier_gates_Feb05.pdf';
const odala =
  'https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Udala/en/Udala-vp-en.pdf#page=6';
const norm = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
type Alias = {
  code: string;
  name: string;
  kind: 'TRANSLITERATION' | 'HISTORICAL';
  url: string;
  provider: string;
  citation?: {
    title: string;
    publisher: string;
    section: string;
    year: number;
  };
};
type Community = {
  Ref_C_PCBS: string;
  CommunityName_Arabic: string;
  CommunityName_English: string;
};

try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply)
    throw new Error('Use no arguments to preview or --apply');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');

  const params = new URLSearchParams({
    where: '1=1',
    outFields: 'Ref_C_PCBS,CommunityName_Arabic,CommunityName_English',
    returnGeometry: 'false',
    orderByFields: 'OBJECTID ASC',
    f: 'json',
  });
  const response = await fetch(`${geomolg}/query?${params}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`GeoMOLG request failed: HTTP ${response.status}`);
  const raw = await response.text();
  const result = JSON.parse(raw) as {
    features?: { attributes: Community }[];
    exceededTransferLimit?: boolean;
  };
  if (!result.features?.length || result.exceededTransferLimit)
    throw new Error('Incomplete GeoMOLG response');
  const digest = createHash('sha256').update(raw).digest('hex');
  const checkedAt = new Date().toISOString();
  const { entries } = JSON.parse(
    await readFile(
      new URL(
        '../data/pcbs-rural-localities-2017.matched.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as {
    entries: { externalCode: string; nameAr: string; nameEn: string }[];
  };
  const byCode = Map.groupBy(result.features, (row) => {
    const code = String(row.attributes.Ref_C_PCBS ?? '').trim();
    return /^\d{1,6}$/.test(code) ? code.padStart(6, '0') : '';
  });
  const candidates: Alias[] = [];
  for (const entry of entries) {
    const matches = byCode
      .get(entry.externalCode)
      ?.filter(
        ({ attributes }) =>
          typeof attributes.CommunityName_Arabic === 'string' &&
          norm(attributes.CommunityName_Arabic) === norm(entry.nameAr),
      );
    const spellings = new Map<string, string>();
    for (const match of matches ?? []) {
      const name = match.attributes.CommunityName_English?.trim().replace(
        /\s+/g,
        ' ',
      );
      if (
        name &&
        name.length <= 150 &&
        /^[\p{Script=Latin}\p{M}\s.'’(),-]+$/u.test(name)
      )
        spellings.set(norm(name), name);
    }
    if (spellings.size !== 1) continue;
    const [nameKey, name] = [...spellings.entries()][0];
    if (nameKey === norm(entry.nameEn)) continue;
    candidates.push({
      code: entry.externalCode,
      name,
      kind: 'TRANSLITERATION',
      url: geomolg,
      provider: 'GEOMOLG_NAME',
    });
  }
  candidates.push({
    code: '301535',
    name: 'Saint Maria Castle',
    kind: 'HISTORICAL',
    url: abud,
    provider: 'MOTA_HISTORICAL_NAME',
  });
  candidates.push(
    {
      code: '010015',
      name: 'Tinnik',
      kind: 'TRANSLITERATION',
      url: ocha,
      provider: 'OCHA_MAP_NAME',
      citation: {
        title: 'Barrier Gates: Northern West Bank',
        publisher: 'UN OCHA',
        section: 'Jenin area map label',
        year: 2005,
      },
    },
    {
      code: '010005',
      name: 'Zabuba',
      kind: 'TRANSLITERATION',
      url: ocha,
      provider: 'OCHA_MAP_NAME',
      citation: {
        title: 'Barrier Gates: Northern West Bank',
        publisher: 'UN OCHA',
        section: 'Jenin area map label',
        year: 2005,
      },
    },
    {
      code: '151180',
      name: 'Khirbet Mattar',
      kind: 'HISTORICAL',
      url: odala,
      provider: 'ARIJ_HISTORICAL_NAME',
      citation: {
        title: 'Odala Village Profile',
        publisher: 'Applied Research Institute – Jerusalem (ARIJ)',
        section: 'History',
        year: 2014,
      },
    },
  );
  const aliases = Map.groupBy(candidates, (row) => row.code);

  const villages = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710025)`
          .affectedCount()
          .build(),
      );
    const active = await tx.orm.public.Village.where({ deletedAt: null })
      .orderBy((v) => v.id.asc())
      .all();
    const refs = new Map(
      (
        await tx.orm.public.VillageReference.where({
          provider: 'PCBS_LOCALITY',
        }).all()
      ).map((r) => [r.villageId, r.externalCode]),
    );
    const sourceIds = new Map<string, number>();
    const report = [];
    for (const original of active) {
      const code = refs.get(original.id);
      const rows = code ? (aliases.get(code) ?? []) : [];
      if (actor && rows.length)
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${original.id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
      const village =
        actor && rows.length
          ? await tx.orm.public.Village.first({
              id: original.id,
              deletedAt: null,
            })
          : original;
      if (!village)
        throw new Error(`Village ${original.id} changed during import; rerun`);
      const before = await tx.orm.public.VillageName.where({
        villageId: village.id,
      }).all();
      const existing = new Set(
        [
          village.nameAr,
          village.nameEn ?? '',
          ...before.map((row) => row.name),
        ].map(norm),
      );
      const added: string[] = [];
      for (const row of rows) {
        if (
          existing.has(norm(row.name)) ||
          (await tx.orm.public.VillageReference.first({
            villageId: village.id,
            provider: row.provider,
          }))
        )
          continue;
        existing.add(norm(row.name));
        added.push(row.name);
        if (!actor) continue;
        let sourceId = sourceIds.get(row.url);
        if (sourceId === undefined) {
          const saved = await tx.orm.public.Source.where({ url: row.url })
            .orderBy((s) => s.id.asc())
            .first();
          const source =
            saved ??
            (await tx.orm.public.Source.create({
              url: row.url,
              title:
                row.citation?.title ??
                (row.url === geomolg
                  ? 'GeoMOLG Palestinian Communities'
                  : 'Dormition of the Theotokos Church – Al-Aboudieh'),
              publisher:
                row.citation?.publisher ??
                (row.url === geomolg
                  ? 'Palestinian Ministry of Local Government'
                  : 'Palestinian Ministry of Tourism and Antiquities'),
            }));
          sourceId = source.id;
          sourceIds.set(row.url, sourceId);
          if (!saved)
            await tx.orm.public.AuditLog.create({
              actorId: actor.id,
              action: 'CREATE',
              entityType: 'Source',
              entityId: sourceId,
              after: source,
            });
        }
        const alias = await tx.orm.public.VillageName.create({
          villageId: village.id,
          name: row.name,
          kind: row.kind,
          language: 'en',
        });
        const evidence = {
          alias: row.name,
          aliasKind: row.kind,
          checkedAt,
          ...(row.citation
            ? { section: row.citation.section }
            : row.url === geomolg
              ? { sha256: digest }
              : { historicalPeriod: '12th century, according to the source' }),
        };
        await tx.orm.public.VillageReference.create({
          provider: row.provider,
          externalCode: row.code,
          villageId: village.id,
          sourceId,
          sourceType: 'RURAL',
          referenceYear: row.citation?.year ?? Number(checkedAt.slice(0, 4)),
          importedById: actor.id,
          evidence,
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'CREATE',
          entityType: 'VillageName',
          entityId: alias.id,
          after: { ...alias, sourceId, evidence },
        });
      }
      if (actor && added.length) {
        await tx.orm.public.Village.where({ id: village.id }).updateAll({
          version: village.version + 1,
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'UPDATE',
          entityType: 'Village',
          entityId: village.id,
          before: { version: village.version },
          after: { version: village.version + 1, addedAliases: added },
        });
      }
      report.push({
        id: village.id,
        nameAr: village.nameAr,
        nameEn: village.nameEn,
        added,
        total: before.length + added.length,
      });
    }
    return report;
  });
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', villages }));
} finally {
  await db.close();
}
