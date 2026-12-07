import { PopulationService } from '../src/population/population.service.ts';
import { db } from '../src/prisma/db.ts';
import { PrismaService } from '../src/prisma/prisma.service.ts';

const url =
  'https://services8.arcgis.com/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0';

try {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');
  const actor = await db.orm.public.User.first({
    email,
    role: 'ADMIN',
    isActive: true,
  });
  if (!actor) throw new Error('Select an active administrator');

  const sources = await db.orm.public.Source.where({ url }).all();
  const sourceIds = new Set(sources.map((source) => source.id));
  const audits = await db.orm.public.AuditLog.where({
    entityType: 'PopulationRecord',
    action: 'CREATE',
  }).all();
  const importedIds = new Set(
    audits.flatMap((audit) => {
      const after = audit.after as {
        evidence?: { url?: string; field?: string };
      } | null;
      return after?.evidence?.url === url &&
        after.evidence.field === 'Number_of_Population'
        ? [audit.entityId]
        : [];
    }),
  );
  const rows = await db.orm.public.PopulationRecord.where({
    referenceYear: 2017,
    deletedAt: null,
  }).all();
  const service = new PopulationService(new PrismaService());
  let verified = 0;
  let alreadyVerified = 0;
  let edited = 0;
  for (const row of rows) {
    if (!importedIds.has(row.id) || !sourceIds.has(row.sourceId)) continue;
    if (row.status === 'VERIFIED') {
      alreadyVerified++;
      continue;
    }
    if (row.version !== 1) {
      edited++;
      continue;
    }
    await service.write(
      row.villageId,
      actor.id,
      undefined,
      row.id,
      row.version,
      'VERIFY',
    );
    verified++;
  }
  console.log(JSON.stringify({ verified, alreadyVerified, edited }));
} finally {
  await db.close();
}
