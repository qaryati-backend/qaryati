import 'dotenv/config';
import { db } from '../src/prisma/db.ts';
import { hashPassword } from '../src/auth/password.ts';

// Run once with BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in the environment.
try {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    !password ||
    password.length < 12 ||
    password.length > 128
  ) {
    throw new Error(
      'Provide a valid BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of 12-128 characters',
    );
  }
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    // Serialize bootstrap invocations; never promote or overwrite an existing account.
    await tx.execute(
      db.raw.sql`SELECT pg_advisory_xact_lock(710014)`.affectedCount().build(),
    );
    if (await tx.orm.public.User.where({ role: 'ADMIN' }).first())
      throw new Error('An administrator already exists');
    if (await tx.orm.public.User.where({ email }).first())
      throw new Error('Email already exists');
    const user = await tx.orm.public.User.create({
      email,
      passwordHash,
      displayName: 'Administrator',
      role: 'ADMIN',
    });
    await tx.orm.public.AuditLog.create({
      actorId: user.id,
      action: 'CREATE',
      entityType: 'User',
      entityId: user.id,
      after: {
        id: user.id,
        email: user.email,
        role: user.role,
        bootstrap: true,
      },
    });
  });
  console.log(
    'Administrator created. Remove bootstrap credentials from your environment.',
  );
} catch (error) {
  // Unexpected driver errors can contain connection details; do not print them.
  console.error(
    error instanceof Error && !('code' in error)
      ? error.message
      : 'Administrator creation failed',
  );
  process.exitCode = 1;
} finally {
  delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
  await db.close();
}
