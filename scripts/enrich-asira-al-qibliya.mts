import { db } from '../src/prisma/db.ts';
import { PrismaService } from '../src/prisma/prisma.service.ts';
import { VillagesService } from '../src/villages/villages.service.ts';
import { OpenMeteoElevationProvider } from '../src/villages/elevation.provider.ts';

const fields = {
  localAuthority: 'Asira al Qibliya Village Council',
  latitude: 32.17842,
  longitude: 35.21569,
  elevationMeters: 579,
  landAreaKm2: 6.44,
  locationDescription:
    'Southwest of Nablus, west of Madama. Coordinates and approximate elevation are from GeoNames record 284594 (SRTM3). Total village land is about 6,440 dunums according to the Land Research Center. The village council is listed by the Central Elections Commission.',
};

try {
  const email = process.env.SEED_ADMIN_EMAIL;
  if (!email)
    throw new Error('Select an active administrator via SEED_ADMIN_EMAIL');
  const actor = await db.orm.public.User.first({
    email,
    role: 'ADMIN',
    isActive: true,
  });
  if (!actor)
    throw new Error('Select an active administrator via SEED_ADMIN_EMAIL');
  const reference = await db.orm.public.VillageReference.first({
    provider: 'PCBS_LOCALITY',
    externalCode: '151095',
  });
  if (!reference) throw new Error('Import the PCBS rural localities first');
  const service = new VillagesService(
    new PrismaService(),
    new OpenMeteoElevationProvider(),
  );
  const village = await service.findOne(reference.villageId);
  const changes = Object.fromEntries(
    Object.entries(fields).filter(
      ([field]) => village[field as keyof typeof fields] === null,
    ),
  );
  if ((village.latitude === null) !== (village.longitude === null)) {
    throw new Error(
      'Review incomplete coordinates before applying this enrichment',
    );
  }
  if (Object.keys(changes).length > 0) {
    await service.update(
      village.id,
      {
        nameAr: village.nameAr,
        nameEn: village.nameEn,
        governorateId: village.governorateId,
        localAuthority: village.localAuthority,
        latitude: village.latitude,
        longitude: village.longitude,
        elevationMeters: village.elevationMeters,
        landAreaKm2: village.landAreaKm2,
        locationDescription: village.locationDescription,
        aliases: village.aliases.map(({ name, kind, language }) => ({
          name,
          kind,
          language,
        })),
        version: village.version,
        ...changes,
      },
      actor.id,
    );
  }
  console.log(
    JSON.stringify({ villageId: village.id, populated: Object.keys(changes) }),
  );
} finally {
  await db.close();
}
