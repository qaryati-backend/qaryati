import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

// A one-way fingerprint of the salted hash invalidates tokens after a reset.
export function credentialVersion(passwordHash: string) {
  return createHash('sha256').update(passwordHash).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = (await derive(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  const [algorithm, salt, digest, extra] = encoded.split(':');
  if (
    algorithm !== 'scrypt' ||
    extra !== undefined ||
    !/^[a-f0-9]{32}$/.test(salt ?? '') ||
    !/^[a-f0-9]{128}$/.test(digest ?? '')
  )
    return false;
  const expected = Buffer.from(digest, 'hex');
  const actual = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, expected);
}
