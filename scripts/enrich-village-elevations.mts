import { readFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';

const provider = 'COPERNICUS_DEM_ELEVATION';

try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply)
    throw new Error('Use no arguments to preview or --apply to write');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');

  const snapshot = JSON.parse(
    (
      await readFile(
        new URL('../data/village-elevations.copernicus.json', import.meta.url),
        'utf8',
      )
    ).replace(/^\uFEFF/, ''),
  ) as {
    source: string;
    referenceYear: number;
    checkedDate: string;
    entries: [number, number, number][];
  };
  const { source: url, referenceYear, checkedDate } = snapshot;
  const byPoint = new Map<string, number>();
  for (const [latitude, longitude, elevation] of snapshot.entries) {
    const key = `${latitude},${longitude}`;
    if (
      ![latitude, longitude, elevation].every(Number.isFinite) ||
      (byPoint.has(key) && byPoint.get(key) !== elevation)
    )
      throw new Error(`Invalid elevation snapshot entry for ${key}`);
    byPoint.set(key, elevation);
  }
  const villages = await db.orm.public.Village.where({ deletedAt: null })
    .orderBy((row) => row.id.asc())
    .all();
  const refs = new Map(
    (
      await db.orm.public.VillageReference.where({
        provider: 'PCBS_LOCALITY',
      }).all()
    ).map((ref) => [ref.villageId, ref]),
  );
  const sourcedEstimates = new Set(
    (await db.orm.public.VillageReference.where({ provider }).all()).map(
      (ref) => ref.villageId,
    ),
  );
  const candidates = villages.flatMap((village) => {
    const { latitude, longitude, elevationMeters } = village;
    const ref = refs.get(village.id);
    return ref &&
      latitude !== null &&
      longitude !== null &&
      elevationMeters === null &&
      !sourcedEstimates.has(village.id)
      ? [{ village, ref, latitude, longitude }]
      : [];
  });

  const estimates = new Map<number, number>();
  for (const { village, latitude, longitude } of candidates) {
    const value = byPoint.get(`${latitude},${longitude}`);
    if (value !== undefined) estimates.set(village.id, value);
  }

  if (actor && estimates.size) {
    await db.transaction(async (tx) => {
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710021)`
          .affectedCount()
          .build(),
      );
      const title = 'Open-Meteo / Copernicus DEM GLO-90';
      const existing = await tx.orm.public.Source.where({ url, title })
        .orderBy((row) => row.id.asc())
        .first();
      const source =
        existing ??
        (await tx.orm.public.Source.create({
          url,
          title,
          publisher: 'Open-Meteo / Copernicus Programme',
          referenceText:
            'Terrain height at the village point, estimated from the 2021 Copernicus GLO-90 model (90 m resolution). DOI: 10.5270/ESA-c5d3d65.',
        }));
      if (!existing)
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'CREATE',
          entityType: 'Source',
          entityId: source.id,
          after: source,
        });
      const checkedAt = new Date().toISOString();
      for (const { village, ref, latitude, longitude } of candidates) {
        const id = village.id;
        const value = estimates.get(id);
        if (value === undefined) continue;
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
          current.elevationMeters !== null
        )
          throw new Error(`Village ${id} changed during import; rerun`);
        const evidence = {
          latitude,
          longitude,
          elevationMeters: value,
          checkedDate,
          checkedAt,
          resolutionMeters: 90,
        };
        await tx.orm.public.VillageReference.create({
          villageId: id,
          provider,
          externalCode: ref.externalCode,
          sourceId: source.id,
          sourceType: ref.sourceType,
          referenceYear,
          importedById: actor.id,
          evidence,
        });
        await tx.orm.public.Village.where({ id }).updateAll({
          elevationMeters: value,
          version: current.version + 1,
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'UPDATE',
          entityType: 'Village',
          entityId: id,
          before: { elevationMeters: null, version: current.version },
          after: {
            elevationMeters: value,
            version: current.version + 1,
            sourceId: source.id,
            evidence,
          },
        });
      }
    });
  }

  console.log(
    JSON.stringify({
      villages: villages.map(({ id, nameAr, elevationMeters }) => ({
        id,
        nameAr,
        elevationMeters: estimates.get(id) ?? elevationMeters,
        status: estimates.has(id)
          ? apply
            ? 'updated'
            : 'planned'
          : elevationMeters !== null
            ? 'preserved'
            : 'unavailable',
      })),
    }),
  );
} finally {
  await db.close();
}
