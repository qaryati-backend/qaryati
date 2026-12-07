import 'dotenv/config';
import { db } from '../src/prisma/db.ts';
import { resetAdminPassword } from '../src/auth/reset-admin-password.ts';

try {
  const email = process.env.RESET_ACCOUNT_EMAIL;
  const password = process.env.RESET_ACCOUNT_PASSWORD;
  if (!email || !password) throw new Error('Missing recovery input');
  await resetAdminPassword(db, email, password);
  console.log(
    'Administrator password updated. Sign in with your new password.',
  );
} catch {
  console.error(
    'Password reset failed. Check the email, password length (12-128), active administrator status and database connectivity.',
  );
  process.exitCode = 1;
} finally {
  delete process.env.RESET_ACCOUNT_PASSWORD;
  await db.close();
}
