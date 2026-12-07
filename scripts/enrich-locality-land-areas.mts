import { db } from '../src/prisma/db.ts';

const base = 'https://orthophotos.geomolg.ps/adaptor/rest/services/';
const communities = base + 'Communities_06/MapServer/1';
const boundaries = base + 'CommunitiesLandBoundary_04/MapServer/0';
const provider = 'GEOMOLG_LAND_AREA';
const prefix = 'Communities_LandBoundaries.';
const pcbsCode = (value: unknown) => {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^\d{1,6}$/.test(text) ? text.padStart(6, '0') : '';
};
const normalize = (s: unknown) =>
  typeof s === 'string'
    ? s
        .normalize('NFKC')
        .replace(/\p{M}/gu, '')
        .replace(/[^\p{L}\p{N}]/gu, '')
    : '';

async function query(layer: string, fields: string[]) {
  const params = new URLSearchParams({
    where: '1=1',
    outFields: fields.join(','),
    returnGeometry: 'false',
    f: 'json',
  });
  const response = await fetch(`${layer}/query?${params}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`GeoMOLG request failed: ${response.status}`);
  const result = (await response.json()) as {
    features?: { attributes: Record<string, string | number | null> }[];
    exceededTransferLimit?: boolean;
  };
  if (!result.features?.length || result.exceededTransferLimit)
    throw new Error('Incomplete GeoMOLG layer');
  return result.features.map((feature) => feature.attributes);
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
  const boundaryFields = [
    'Ref_C_MOLG',
    'CommunityName_Arabic',
    'GovernorateName_Arabic',
    'Shape_Area',
  ];
  const [mapping, shapes, metadata] = await Promise.all([
    query(communities, ['Ref_C_PCBS', ...boundaryFields.slice(0, 3)]),
    query(
      boundaries,
      boundaryFields.map((f) => prefix + f),
    ),
    fetch(boundaries + '?f=json', { signal: AbortSignal.timeout(15000) }).then(
      (response) => response.json(),
    ) as Promise<{ extent?: { spatialReference?: { wkid?: number } } }>,
  ]);
  if (metadata.extent?.spatialReference?.wkid !== 28191)
    throw new Error('Unexpected area coordinate system');
  const mapByCode = Map.groupBy(mapping, (v) => pcbsCode(v.Ref_C_PCBS));
  const byShape = Map.groupBy(shapes, (v) =>
    String(v[prefix + 'Ref_C_MOLG']).trim(),
  );
  const checkedAt = new Date().toISOString();

  const villages = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710021)`
          .affectedCount()
          .build(),
      );
    const rows = await tx.orm.public.Village.where({ deletedAt: null })
      .orderBy((v) => v.id.asc())
      .all();
    const refs = new Map(
      (
        await tx.orm.public.VillageReference.where({
          provider: 'PCBS_LOCALITY',
        }).all()
      ).map((r) => [r.villageId, r]),
    );
    const report = [];
    let sourceId: number | undefined;
    for (const village of rows) {
      const ref = refs.get(village.id);
      const name = normalize(village.nameAr);
      const candidates =
        ref &&
        mapByCode
          .get(ref.externalCode)
          ?.filter((m) => normalize(m.CommunityName_Arabic) === name);
      const candidate =
        candidates && candidates.length === 1 ? candidates[0] : undefined;
      const code = candidate?.Ref_C_MOLG;
      const polygons =
        typeof code === 'string' && code.trim()
          ? byShape.get(code.trim())
          : undefined;
      const polygon = polygons?.length === 1 ? polygons[0] : undefined;
      const sqm = polygon?.[prefix + 'Shape_Area'];
      const governorate = normalize(candidate?.GovernorateName_Arabic);
      const verified = Boolean(
        name &&
        governorate &&
        normalize(polygon?.[prefix + 'CommunityName_Arabic']) === name &&
        normalize(polygon?.[prefix + 'GovernorateName_Arabic']) ===
          governorate &&
        typeof sqm === 'number' &&
        Number.isFinite(sqm) &&
        sqm > 0,
      );
      const area =
        verified && typeof sqm === 'number'
          ? Math.round(sqm / 1000) / 1000
          : null;
      let changed = false;
      if (area && ref && village.landAreaKm2 === null) {
        if (actor) {
          const id = village.id;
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
          if (!current || current.version !== village.version)
            throw new Error(`Village ${id} changed during enrichment; rerun`);
          if (sourceId === undefined) {
            const existing = await tx.orm.public.Source.where({
              url: boundaries,
            })
              .orderBy((s) => s.id.asc())
              .first();
            const source =
              existing ??
              (await tx.orm.public.Source.create({
                url: boundaries,
                title: 'GeoMOLG Communities Land Boundary',
                publisher: 'Palestinian Ministry of Local Government',
                referenceText:
                  'Projected community land-boundary area (EPSG:28191), in square metres.',
              }));
            sourceId = source.id;
            if (!existing)
              await tx.orm.public.AuditLog.create({
                actorId: actor.id,
                action: 'CREATE',
                entityType: 'Source',
                entityId: source.id,
                after: source,
              });
          }
          const evidence = {
            squareMeters: sqm,
            ministryCode: code,
            mappingUrl: communities,
            checkedAt,
            yearBasis: 'retrieval year; boundary survey date unspecified',
            measurement: 'Area within mapped community land boundary',
          };
          if (
            !(await tx.orm.public.VillageReference.first({
              villageId: id,
              provider,
            }))
          ) {
            await tx.orm.public.VillageReference.create({
              villageId: id,
              provider,
              externalCode: ref.externalCode,
              sourceId,
              sourceType: 'RURAL',
              referenceYear: Number(checkedAt.slice(0, 4)),
              importedById: actor.id,
              evidence,
            });
          }
          await tx.orm.public.Village.where({ id }).updateAll({
            landAreaKm2: area,
            version: current.version + 1,
          });
          await tx.orm.public.AuditLog.create({
            actorId: actor.id,
            action: 'UPDATE',
            entityType: 'Village',
            entityId: id,
            before: { landAreaKm2: null, version: current.version },
            after: {
              landAreaKm2: area,
              version: current.version + 1,
              sourceId,
              evidence,
            },
          });
        }
        changed = true;
      }
      report.push({
        id: village.id,
        nameAr: village.nameAr,
        changed,
        matched: verified,
        areaKm2: changed ? area : village.landAreaKm2,
      });
    }
    return report;
  });
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', villages }));
} finally {
  await db.close();
}
