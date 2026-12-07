import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';

const layer =
  'https://services8.arcgis.com/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0';
const provider = 'PCBS_LOCALITY_POINT';
const normalize = (name: string) =>
  name
    .normalize('NFKC')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');

type Feature = {
  attributes?: { Loc_Code?: string; Loc_Name_Ar?: string };
  geometry?: { x?: number; y?: number };
};
type Entry = { externalCode: string; nameAr: string };

try {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--apply')) {
    throw new Error('Use no arguments for a preview or --apply to write');
  }
  const apply = args.length === 1;
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (apply && !email) throw new Error('Set SEED_ADMIN_EMAIL for application');
  const actor = email
    ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
    : null;
  if (apply && !actor) throw new Error('Select an active administrator');

  const { entries } = JSON.parse(
    await readFile(
      new URL(
        '../data/pcbs-rural-localities-2017.matched.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as { entries: Entry[] };
  const query = new URLSearchParams({
    where: '1=1',
    outFields: 'Loc_Code,Loc_Name_Ar',
    returnGeometry: 'true',
    outSR: '4326',
    orderByFields: 'OBJECTID ASC',
    f: 'json',
  });
  const response = await fetch(`${layer}/query?${query}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`PCBS request failed with HTTP ${response.status}`);
  const body = await response.text();
  const result = JSON.parse(body) as {
    features?: Feature[];
    spatialReference?: { wkid?: number; latestWkid?: number };
    exceededTransferLimit?: boolean;
  };
  if (
    !Array.isArray(result.features) ||
    result.exceededTransferLimit ||
    (result.spatialReference?.latestWkid ?? result.spatialReference?.wkid) !==
      4326
  ) {
    throw new Error('PCBS returned an incomplete or unexpected point layer');
  }
  const digest = createHash('sha256').update(body).digest('hex');
  const checkedAt = new Date().toISOString();
  const byCode = Map.groupBy(
    result.features,
    (feature) => feature.attributes?.Loc_Code,
  );
  const held: string[] = [];
  const matched = entries.flatMap(({ externalCode, nameAr }) => {
    const features = byCode.get(externalCode);
    const feature = features?.[0];
    const { x: longitude, y: latitude } = feature?.geometry ?? {};
    const sourceName = feature?.attributes?.Loc_Name_Ar;
    if (
      features?.length !== 1 ||
      typeof sourceName !== 'string' ||
      normalize(nameAr) !== normalize(sourceName) ||
      typeof longitude !== 'number' ||
      !(longitude >= 34 && longitude <= 36) ||
      typeof latitude !== 'number' ||
      !(latitude >= 31 && latitude <= 33)
    ) {
      held.push(externalCode);
      return [];
    }
    return [{ externalCode, sourceName, latitude, longitude }];
  });

  const report = await db.transaction(async (tx) => {
    const stats = { planned: 0, updated: 0, preserved: 0, unlinked: 0 };
    if (actor && apply) {
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710019)`
          .affectedCount()
          .build(),
      );
    }
    const references = await tx.orm.public.VillageReference.where({
      provider: 'PCBS_LOCALITY',
    }).all();
    const links = new Map(
      references.map((reference) => [reference.externalCode, reference]),
    );
    let sourceId: number | undefined;

    for (const point of matched) {
      const ref = links.get(point.externalCode);
      if (!ref) {
        stats.unlinked++;
        continue;
      }
      const id = ref.villageId;
      if (apply) {
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
      }
      const village = await tx.orm.public.Village.first({
        id,
        deletedAt: null,
      });
      if (
        !village ||
        village.latitude !== null ||
        village.longitude !== null ||
        (await tx.orm.public.VillageReference.first({
          provider,
          villageId: id,
        }))
      ) {
        stats.preserved++;
        continue;
      }
      stats.planned++;
      if (!apply || !actor) continue;

      if (sourceId === undefined) {
        const saved = await tx.orm.public.Source.where({ url: layer })
          .orderBy((row) => row.id.asc())
          .first();
        if (saved) sourceId = saved.id;
        else {
          const source = await tx.orm.public.Source.create({
            title: 'PCBS Localities Point Population 2017',
            publisher: 'Palestinian Central Bureau of Statistics',
            url: layer,
            referenceText:
              'Mapped locality points in WGS84. Reference census 2017.',
          });
          sourceId = source.id;
          await tx.orm.public.AuditLog.create({
            actorId: actor.id,
            action: 'CREATE',
            entityType: 'Source',
            entityId: source.id,
            after: source,
          });
        }
      }
      const { latitude, longitude } = point;
      await tx.orm.public.Village.where({ id }).updateAll({
        latitude,
        longitude,
        version: village.version + 1,
      });
      const evidence = {
        ...point,
        checkedAt,
        responseSha256: digest,
        spatialReference: 'EPSG:4326',
        meaning: 'PCBS locality point',
      };
      await tx.orm.public.VillageReference.create({
        provider,
        externalCode: point.externalCode,
        villageId: id,
        sourceId,
        sourceType: 'RURAL',
        referenceYear: 2017,
        importedById: actor.id,
        evidence,
      });
      await tx.orm.public.AuditLog.create({
        actorId: actor.id,
        action: 'UPDATE',
        entityType: 'Village',
        entityId: id,
        before: { latitude: null, longitude: null, version: village.version },
        after: {
          latitude,
          longitude,
          version: village.version + 1,
          sourceId,
          evidence,
        },
      });
      stats.updated++;
    }
    return stats;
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
