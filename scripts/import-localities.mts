import 'dotenv/config';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';
import { importLocalities } from '../src/villages/import-localities.ts';

try {
  if (process.argv.slice(2).some((arg) => arg !== '--apply'))
    throw new Error('Unknown command argument');
  const dataset: unknown = JSON.parse(
    await readFile(
      new URL(
        '../data/pcbs-rural-localities-2017.matched.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const admins = await db.orm.public.User.where({
    role: 'ADMIN',
    isActive: true,
  }).all();
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor = email
    ? admins.find((record) => record.email === email)
    : admins.length === 1
      ? admins[0]
      : undefined;
  if (!actor)
    throw new Error('Select an active administrator with SEED_ADMIN_EMAIL');
  const report = await importLocalities(
    db,
    actor.id,
    dataset,
    process.argv.includes('--apply'),
  );
  const dir = new URL('../.tmp/localities/', import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL('import-report.json', dir),
    JSON.stringify(report, null, 2),
    'utf8',
  );
  console.log(
    JSON.stringify(
      {
        mode: report.mode,
        dataset: report.dataset,
        created: report.created.length,
        planned: report.planned.length,
        preserved: report.preserved.length,
        held: report.held.length,
        report: '.tmp/localities/import-report.json',
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(
    error instanceof Error &&
      /^(Invalid|Missing|An active|Select|Unknown)/.test(error.message)
      ? error.message
      : 'Locality import failed; check migrations/database. No partial import is committed.',
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
