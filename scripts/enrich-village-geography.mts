import { db } from '../src/prisma/db.ts';

const publisher = 'Applied Research Institute – Jerusalem (ARIJ)';
const conservation = {
  url: 'https://www.palestinenature.org/conservation/Final-Biodiversity-Conservation-Plan-for-WHP-23-December-2019--by-Roubina-Ghattas.pdf',
  title: 'Biodiversity conservation plan for the Land of Olives and Vines',
  citation:
    'Table 3.1, Area (dunum), attributed to ARIJ village profiles (2010).',
  year: 2010,
  publisher: 'Palestine Institute for Biodiversity and Sustainability',
};
const furushStudy = {
  url: 'https://www.lrcj.org/en/article/1263/index.html',
  title: 'Furush Beit Dajan locality description',
  citation:
    'Total village area in the locality description, attributed to GIS-LRC.',
  year: 2018,
  publisher: 'Land Research Center',
};
const areas = new Map([
  [
    '150805',
    {
      name: 'Al Badhan',
      dunums: 13281,
      path: 'Nablus/al-Badan/en/al-Badan-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '150825',
    {
      name: 'An Nassariya',
      dunums: 8203,
      path: 'Nablus/al-Nasiriyya/en/al-Nassariya-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '150840',
    {
      name: "Al 'Aqrabaniya",
      dunums: 13574,
      path: 'Nablus/al-Aqrabaniya/en/al-Aqrabaniya-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '150860',
    {
      name: 'Beit Iba',
      dunums: 4565,
      path: 'Nablus/Bayt-Iba/en/Bayt-Iba-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '150865',
    {
      name: 'Beit Hasan',
      dunums: 4281,
      path: 'Nablus/Bayt-Hasan/en/BaytHasan-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '151030',
    { name: 'Furush Beit Dajan', dunums: 20082, path: '', study: furushStudy },
  ],
  [
    '151180',
    {
      name: 'Odala',
      dunums: 1466,
      path: 'Nablus/Udala/en/Udala-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '151385',
    {
      name: 'Majdal Bani Fadil',
      dunums: 6651,
      path: 'Nablus/Majdal-Bani-Fadil/en/Majdal-Bani-Fadil-vp-en.pdf',
      year: 2014,
    },
  ],
  [
    '251315',
    { name: 'Yasuf', dunums: 6037, path: 'Nablus/Yasuf/en/Yasuf-vp-en.pdf' },
  ],
  [
    '301520',
    {
      name: 'Jilijliya',
      dunums: 7499,
      path: 'Ramallah/Jiljilyya/en/Jilijliya-vp-en.pdf',
    },
  ],
  [
    '301525',
    { name: "'Ajjul", dunums: 6547, path: 'Ramallah/Ajjul/en/Ajjul_vp_en.pdf' },
  ],
  [
    '452170',
    { name: 'Al Walaja', dunums: 4328, path: '', study: conservation },
  ],
  ['452230', { name: 'Husan', dunums: 7361, path: '', study: conservation }],
]);
const profiles = 'https://www.palestineremembered.com/images/V2/Books/Arij/';
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const radians = Math.PI / 180;
type Point = { latitude: number | null; longitude: number | null };
type LocatedPoint = { latitude: number; longitude: number };
function located<T extends Point>(value: T): value is T & LocatedPoint {
  return value.latitude !== null && value.longitude !== null;
}
function relative(from: LocatedPoint, to: LocatedPoint) {
  const a = from.latitude * radians;
  const b = to.latitude * radians;
  const d = (to.longitude - from.longitude) * radians;
  const h =
    Math.sin((b - a) / 2) ** 2 +
    Math.cos(a) * Math.cos(b) * Math.sin(d / 2) ** 2;
  const bearing =
    Math.atan2(
      Math.sin(d) * Math.cos(b),
      Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d),
    ) / radians;
  return {
    km: 12742 * Math.asin(Math.sqrt(Math.min(1, h))),
    direction: directions[Math.round((bearing + 360) / 45) % 8],
  };
}

try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply)
    throw new Error('Use no arguments for a preview, or --apply');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');

  const report = await db.transaction(async (tx) => {
    if (actor) {
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710020)`
          .affectedCount()
          .build(),
      );
    }
    const villages = await tx.orm.public.Village.where({ deletedAt: null })
      .orderBy((v) => v.id.asc())
      .all();
    const governorates = new Map(
      (await tx.orm.public.Governorate.all()).map((g) => [
        g.id,
        g.nameEn || g.nameAr,
      ]),
    );
    const references = await tx.orm.public.VillageReference.where({
      provider: 'PCBS_LOCALITY',
    }).all();
    const byVillage = new Map(references.map((ref) => [ref.villageId, ref]));
    const points = villages.filter(located);
    const rows = [];
    for (const original of villages) {
      const id = original.id;
      if (actor) {
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
      }
      const village = actor
        ? await tx.orm.public.Village.first({ id, deletedAt: null })
        : original;
      if (!village)
        throw new Error(`Village ${id} changed during review; rerun`);
      const ref = byVillage.get(id);
      const match = ref && areas.get(ref.externalCode);
      const area =
        match && match.name === village.nameEn && village.landAreaKm2 === null
          ? match
          : undefined;
      const changes: { locationDescription?: string; landAreaKm2?: number } =
        {};
      const nearby = [];
      if (village.locationDescription === null && located(village)) {
        const neighbors = points
          .filter((point) => point.id !== id)
          .map((point) => ({
            id: point.id,
            name: point.nameEn || point.nameAr,
            ...relative(village, point),
          }))
          .sort((a, b) => a.km - b.km || a.id - b.id)
          .slice(0, 3);
        nearby.push(...neighbors);
        const latitude = `${Math.abs(village.latitude).toFixed(5)}° ${village.latitude < 0 ? 'S' : 'N'}`;
        const longitude = `${Math.abs(village.longitude).toFixed(5)}° ${village.longitude < 0 ? 'W' : 'E'}`;
        const place = governorates.get(village.governorateId);
        const surroundings = nearby.map(
          (n) =>
            `${n.name} (${n.km < 0.05 ? 'less than 0.05' : n.km.toFixed(1)} km ${n.direction})`,
        );
        changes.locationDescription = [
          `${village.nameEn || village.nameAr} is in ${place} Governorate. Its recorded locality point is ${latitude}, ${longitude}.`,
          surroundings.length
            ? `Closest mapped villages in this directory: ${surroundings.join('; ')}. Distances are approximate straight-line distances from the locality point.`
            : '',
        ]
          .filter(Boolean)
          .join(' ');
      }
      if (area) changes.landAreaKm2 = area.dunums / 1000;
      const updated = Object.keys(changes);
      if (actor && updated.length) {
        let areaEvidence;
        if (area && ref) {
          const study = 'study' in area ? area.study : undefined;
          const url = study?.url ?? profiles + area.path;
          const areaProvider =
            study === furushStudy ? 'LRC_TOTAL_AREA' : 'ARIJ_TOTAL_AREA';
          const existing = await tx.orm.public.Source.where({ url })
            .orderBy((s) => s.id.asc())
            .first();
          const source =
            existing ??
            (await tx.orm.public.Source.create({
              url,
              publisher: study?.publisher ?? publisher,
              title: study?.title ?? `${area.name} Village Profile`,
              referenceText:
                study?.citation ??
                'Land use and land cover table, Total Area row.',
            }));
          if (!existing)
            await tx.orm.public.AuditLog.create({
              actorId: actor.id,
              action: 'CREATE',
              entityType: 'Source',
              entityId: source.id,
              after: source,
            });
          areaEvidence = {
            sourceId: source.id,
            url,
            reportedDunums: area.dunums,
            measurement: 'Published total locality land area',
            referenceYear:
              study?.year ?? ('year' in area ? area.year : undefined) ?? 2012,
          };
          if (
            !(await tx.orm.public.VillageReference.first({
              provider: areaProvider,
              villageId: id,
            }))
          ) {
            await tx.orm.public.VillageReference.create({
              provider: areaProvider,
              externalCode: ref.externalCode,
              villageId: id,
              sourceId: source.id,
              sourceType: 'RURAL',
              referenceYear: areaEvidence.referenceYear,
              importedById: actor.id,
              evidence: areaEvidence,
            });
          }
        }
        await tx.orm.public.Village.where({ id }).updateAll({
          ...changes,
          version: village.version + 1,
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'UPDATE',
          entityType: 'Village',
          entityId: id,
          before: {
            landAreaKm2: village.landAreaKm2,
            locationDescription: village.locationDescription,
            version: village.version,
          },
          after: {
            ...changes,
            version: village.version + 1,
            ...(areaEvidence && { areaEvidence }),
            ...(changes.locationDescription && {
              geographyEvidence: {
                latitude: village.latitude,
                longitude: village.longitude,
                neighbors: nearby,
              },
            }),
          },
        });
      }
      rows.push({
        id,
        nameAr: village.nameAr,
        nameEn: village.nameEn,
        governorate: governorates.get(village.governorateId),
        updated,
        areaKm2: changes.landAreaKm2 ?? village.landAreaKm2,
        hasDescription: Boolean(
          changes.locationDescription ?? village.locationDescription,
        ),
      });
    }
    return rows;
  });
  console.log(
    JSON.stringify({ mode: apply ? 'apply' : 'preview', villages: report }),
  );
} finally {
  await db.close();
}
