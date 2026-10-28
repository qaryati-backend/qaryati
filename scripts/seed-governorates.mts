// ESM entry point for an operator-controlled reference-data import.
import 'dotenv/config';
import { db } from '../src/prisma/db.ts';
import { seedGovernorates } from '../src/governorates/seed-governorates.ts';

try {
  if (process.argv.slice(2).some((arg) => arg !== '--apply'))
    throw new Error('Use no arguments for preview, or --apply to import');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const admins = await db.orm.public.User.where({
    role: 'ADMIN',
    isActive: true,
  }).all();
  const actor = email
    ? admins.find((admin) => admin.email === email)
    : admins.length === 1
      ? admins[0]
      : undefined;
  if (!actor)
    throw new Error(
      'Set SEED_ADMIN_EMAIL to an active administrator; automatic selection requires exactly one active administrator',
    );
  const result = await seedGovernorates(
    db,
    actor.id,
    process.argv.includes('--apply'),
  );
  console.log(JSON.stringify(result, null, 2));
} catch {
  console.error(
    'Governorate import failed. Check database connectivity, active administrator selection and command arguments. No partial import is committed.',
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
