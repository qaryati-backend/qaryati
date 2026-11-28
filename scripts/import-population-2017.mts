import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';

const url =
  'https://services8.arcgis.com/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0';
const referenceYear = 2017;
const normalize = (name: string) =>
  name
    .normalize('NFKC')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
type CensusRow = {
  Loc_Code: string;
  Loc_Name_Ar: unknown;
  Number_of_Population: unknown;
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

  const { entries } = JSON.parse(
    await readFile(
      new URL(
        '../data/pcbs-rural-localities-2017.matched.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as { entries: { externalCode: string; nameAr: string }[] };
  const params = new URLSearchParams({
    where: '1=1',
    outFields: 'Loc_Code,Loc_Name_Ar,Number_of_Population',
    returnGeometry: 'false',
    orderByFields: 'OBJECTID ASC',
    f: 'json',
  });
  const response = await fetch(`${url}/query?${params}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`PCBS census request failed: HTTP ${response.status}`);
  const body = await response.text();
  const census = JSON.parse(body) as {
    features?: { attributes: CensusRow }[];
    exceededTransferLimit?: boolean;
  };
  if (!Array.isArray(census.features) || census.exceededTransferLimit)
    throw new Error('Incomplete census response');
  const byCode = Map.groupBy(
    census.features,
    (feature) => feature.attributes.Loc_Code,
  );
  const checkedAt = new Date().toISOString();
  const responseSha256 = createHash('sha256').update(body).digest('hex');
  const held: string[] = [];
  const matched = entries.flatMap(({ externalCode, nameAr }) => {
    const candidates = byCode.get(externalCode);
    const row = candidates?.[0]?.attributes;
    const population = row?.Number_of_Population;
    if (
      candidates?.length !== 1 ||
      typeof row?.Loc_Name_Ar !== 'string' ||
      normalize(row.Loc_Name_Ar) !== normalize(nameAr) ||
      typeof population !== 'number' ||
      !Number.isInteger(population) ||
      population < 0 ||
      population > 2147483647
    ) {
      held.push(externalCode);
      return [];
    }
    return [{ externalCode, population, sourceName: row.Loc_Name_Ar }];
  });

  const report = await db.transaction(async (tx) => {
    const result = {
      planned: 0,
      created: 0,
      preserved: 0,
      conflicts: [] as string[],
      unlinked: [] as string[],
    };
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710022)`
          .affectedCount()
          .build(),
      );
    const refs = new Map(
      (
        await tx.orm.public.VillageReference.where({
          provider: 'PCBS_LOCALITY',
        }).all()
      ).map((ref) => [ref.externalCode, ref.villageId]),
    );
    const sources = await tx.orm.public.Source.where({ url })
      .orderBy((row) => row.id.asc())
      .all();
    const sourceIds = new Set(sources.map((source) => source.id));
    let sourceId = sources[0]?.id;
    for (const entry of matched) {
      const villageId = refs.get(entry.externalCode);
      if (villageId && actor)
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${villageId} FOR UPDATE`
            .affectedCount()
            .build(),
        );
      if (
        !villageId ||
        !(await tx.orm.public.Village.first({ id: villageId, deletedAt: null }))
      ) {
        result.unlinked.push(entry.externalCode);
        continue;
      }
      const records = sourceIds.size
        ? await tx.orm.public.PopulationRecord.where({
            villageId,
            referenceYear,
          }).all()
        : [];
      const existing = records.filter((record) =>
        sourceIds.has(record.sourceId),
      );
      if (existing.length) {
        result.preserved++;
        if (existing.some((record) => record.population !== entry.population))
          result.conflicts.push(entry.externalCode);
        continue;
      }
      result.planned++;
      if (!actor) continue;
      if (sourceId === undefined) {
        const source = await tx.orm.public.Source.create({
          title: 'PCBS Localities Point Population 2017',
          publisher: 'Palestinian Central Bureau of Statistics',
          url,
          referenceText:
            'Population, Housing and Establishments Census 2017, Number_of_Population field.',
        });
        sourceId = source.id;
        sourceIds.add(source.id);
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'CREATE',
          entityType: 'Source',
          entityId: source.id,
          after: source,
        });
      }
      const record = await tx.orm.public.PopulationRecord.create({
        villageId,
        sourceId,
        referenceYear,
        population: entry.population,
        status: 'DRAFT',
        notes: `PCBS census 2017; locality code ${entry.externalCode}.`,
      });
      await tx.orm.public.AuditLog.create({
        actorId: actor.id,
        action: 'CREATE',
        entityType: 'PopulationRecord',
        entityId: record.id,
        after: {
          ...record,
          evidence: {
            ...entry,
            url,
            field: 'Number_of_Population',
            checkedAt,
            responseSha256,
          },
        },
      });
      result.created++;
    }
    return result;
  });
  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'preview',
        matched: matched.length,
        held,
        ...report,
      },
      null,
      2,
    ),
  );
} finally {
  await db.close();
}
