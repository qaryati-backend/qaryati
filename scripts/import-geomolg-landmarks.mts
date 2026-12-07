import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { GOVERNORATE_NAMES } from '../src/governorates/governorates.reference.ts';
import { db } from '../src/prisma/db.ts';

const url =
  'https://orthophotos.geomolg.ps/adaptor/rest/services/ArchaeologicalSites_02/MapServer/0';
const normalize = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
const types = new Set([
  'khirbeh',
  'tell',
  'monastery',
  'building',
  'palace',
  'ruin',
  'structure',
  'pool',
  'farmhouse',
  'tower',
  'prehistorysite',
  'castle',
]);
type Site = {
  OBJECTID_1: number;
  GIS_ID: number;
  DISTRICT: string;
  LOCALITY: string;
  SITE_NAME: string;
  TYPE: string;
  CLASS: string;
};
type Locality = {
  externalCode: string;
  nameEn: string;
  governorateCode: string;
};

async function query<T>(params: Record<string, string>): Promise<T> {
  const response = await fetch(
    `${url}/query?${new URLSearchParams({ where: '1=1', f: 'json', ...params })}`,
    {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok)
    throw new Error(`GeoMOLG request failed: ${response.status}`);
  return response.json() as Promise<T>;
}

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
  const { entries } = JSON.parse(
    await readFile(
      new URL(
        '../data/pcbs-rural-localities-2017.matched.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as { entries: Locality[] };
  const { count } = await query<{ count: number }>({ returnCountOnly: 'true' });
  if (!Number.isInteger(count) || count < 1 || count > 20000)
    throw new Error('Unexpected GeoMOLG record count');
  const sites: Site[] = [];
  for (let offset = 0; offset < count; offset += 1000) {
    const result = await query<{ features?: { attributes: Site }[] }>({
      outFields: 'OBJECTID_1,GIS_ID,DISTRICT,LOCALITY,SITE_NAME,TYPE,CLASS',
      returnGeometry: 'false',
      orderByFields: 'OBJECTID_1 ASC',
      resultOffset: String(offset),
      resultRecordCount: '1000',
    });
    if (!result.features) throw new Error('Missing GeoMOLG page');
    sites.push(...result.features.map((feature) => feature.attributes));
  }
  if (
    sites.length !== count ||
    new Set(sites.map((site) => site.OBJECTID_1)).size !== count
  ) {
    throw new Error('Incomplete or overlapping GeoMOLG pages');
  }
  const digest = createHash('sha256')
    .update(JSON.stringify(sites))
    .digest('hex');
  const checkedAt = new Date().toISOString();
  const districts = new Map(
    GOVERNORATE_NAMES.flatMap((g) =>
      [g.nameEn, ...g.aliasesEn].map(
        (name) => [normalize(name), g.code] as const,
      ),
    ),
  );
  const byLocality = Map.groupBy(
    entries,
    (v) => `${v.governorateCode}:${normalize(v.nameEn)}`,
  );
  const byCode = new Map(entries.map((entry) => [entry.externalCode, entry]));
  const spellings = await db.orm.public.VillageReference.where({
    provider: 'GEOMOLG_NAME',
  }).all();
  for (const spelling of spellings) {
    const entry = byCode.get(spelling.externalCode);
    const evidence = spelling.evidence as { alias?: unknown } | null;
    if (!entry || typeof evidence?.alias !== 'string') continue;
    const key = `${entry.governorateCode}:${normalize(evidence.alias)}`;
    const candidates = byLocality.get(key) ?? [];
    if (!candidates.includes(entry))
      byLocality.set(key, [...candidates, entry]);
  }
  const matched = new Map<string, Site[]>();
  for (const site of sites) {
    if (
      [
        site.DISTRICT,
        site.LOCALITY,
        site.SITE_NAME,
        site.CLASS,
        site.TYPE,
      ].some((v) => typeof v !== 'string')
    )
      continue;
    const locality = normalize(site.LOCALITY);
    const title = site.SITE_NAME.trim();
    if (
      normalize(site.CLASS) !== 'mainsite' ||
      !types.has(normalize(site.TYPE)) ||
      !Number.isInteger(site.GIS_ID) ||
      site.GIS_ID <= 0 ||
      !title ||
      title.length > 250 ||
      normalize(title) === locality ||
      !normalize(title)
    )
      continue;
    const candidates = byLocality.get(
      `${districts.get(normalize(site.DISTRICT))}:${locality}`,
    );
    if (candidates?.length !== 1) continue;
    const code = candidates[0].externalCode;
    const group = matched.get(code) ?? [];
    group.push(site);
    matched.set(code, group);
  }
  const byGisId = Map.groupBy(sites, (site) => site.GIS_ID);

  const results = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710023)`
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
    const source = await tx.orm.public.Source.where({ url })
      .orderBy((s) => s.id.asc())
      .first();
    let sourceId = source?.id;
    const report = [];
    for (const village of active) {
      const code = refs.get(village.id);
      const sitesForVillage = code ? (matched.get(code) ?? []) : [];
      if (actor && sitesForVillage.length) {
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${village.id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
        if (
          !(await tx.orm.public.Village.first({
            id: village.id,
            deletedAt: null,
          }))
        ) {
          throw new Error(`Village ${village.id} changed during import; rerun`);
        }
      }
      const existing = await tx.orm.public.KnowledgeRecord.where({
        villageId: village.id,
        kind: 'landmarks',
      }).all();
      const published = existing.filter(
        (r) => r.status === 'VERIFIED' && !r.deletedAt,
      );
      let added = 0;
      // Leave curated villages intact to avoid adding a second name for the same site.
      if (!existing.some((r) => r.sourceId !== sourceId)) {
        const groups = Map.groupBy(sitesForVillage, (site) =>
          normalize(site.SITE_NAME),
        );
        for (const [key, group] of groups) {
          if (
            group.length !== 1 ||
            existing.some((r) => normalize(r.title) === key)
          )
            continue;
          const site = group[0];
          if (byGisId.get(site.GIS_ID)?.length !== 1) continue;
          added++;
          if (!actor) continue;
          if (sourceId === undefined) {
            const created = await tx.orm.public.Source.create({
              title: 'GeoMOLG Archaeological Sites inventory',
              url,
              publisher: 'Palestinian Ministry of Local Government',
              referenceText:
                'Official inventory; site names and locality assignments as published.',
            });
            sourceId = created.id;
            await tx.orm.public.AuditLog.create({
              actorId: actor.id,
              action: 'CREATE',
              entityType: 'Source',
              entityId: sourceId,
              after: created,
            });
          }
          const title = site.SITE_NAME.trim();
          const draft = await tx.orm.public.KnowledgeRecord.create({
            villageId: village.id,
            kind: 'landmarks',
            category: 'ARCHAEOLOGICAL',
            title,
            description: `GeoMOLG lists this archaeological site under ${site.LOCALITY.trim()} in ${site.DISTRICT.trim()} District. Inventory type: ${site.TYPE.trim()}.`,
            sourceId,
            status: 'DRAFT',
          });
          const evidence = {
            url,
            gisId: site.GIS_ID,
            locality: site.LOCALITY,
            district: site.DISTRICT,
            localityCode: code,
            checkedAt,
            digest,
          };
          const approved = {
            status: 'VERIFIED' as const,
            verifiedById: actor.id,
            verifiedAt: checkedAt,
            version: 2,
          };
          await tx.orm.public.KnowledgeRecord.where({ id: draft.id }).updateAll(
            approved,
          );
          await tx.orm.public.AuditLog.create({
            actorId: actor.id,
            action: 'CREATE',
            entityType: 'KnowledgeRecord',
            entityId: draft.id,
            after: { ...draft, evidence },
          });
          await tx.orm.public.AuditLog.create({
            actorId: actor.id,
            action: 'VERIFY',
            entityType: 'KnowledgeRecord',
            entityId: draft.id,
            before: draft,
            after: { ...draft, ...approved, evidence },
          });
        }
      }
      report.push({
        id: village.id,
        nameAr: village.nameAr,
        nameEn: village.nameEn,
        added,
        total: published.length + added,
      });
    }
    return report;
  });
  console.log(
    JSON.stringify({
      mode: apply ? 'apply' : 'preview',
      inventory: count,
      villages: results,
    }),
  );
} finally {
  await db.close();
}
