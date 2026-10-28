import type { db } from '../prisma/db';
import { hashPassword } from './password';

/** Local recovery tool for an operator who already has database access. */
export async function resetAdminPassword(
  client: typeof db,
  email: string,
  password: string,
) {
  const normalizedEmail = email.trim().toLowerCase();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.length > 254 ||
    password.length < 12 ||
    password.length > 128
  ) {
    throw new Error('Invalid email or password length');
  }
  const passwordHash = await hashPassword(password);
  return client.transaction(async (tx) => {
    await tx.execute(
      client.raw.sql`SELECT pg_advisory_xact_lock(710016)`
        .affectedCount()
        .build(),
    );
    const user = await tx.orm.public.User.where({
      email: normalizedEmail,
      role: 'ADMIN',
      isActive: true,
    }).first();
    if (!user) throw new Error('Active administrator not found');
    const updated = await tx.orm.public.User.where({ id: user.id }).update({
      passwordHash,
    });
    if (!updated) throw new Error('Account no longer exists');
    await tx.orm.public.AuditLog.create({
      actorId: user.id,
      action: 'UPDATE',
      entityType: 'User',
      entityId: user.id,
      before: { id: user.id, email: user.email },
      after: {
        id: user.id,
        email: user.email,
        passwordReset: true,
        mode: 'operator-local-recovery',
      },
    });
    return { id: user.id, email: user.email };
  });
}
