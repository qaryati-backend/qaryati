import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('salts hashes and verifies the correct password only', async () => {
    const password = 'a-long-test-password';
    const a = await hashPassword(password);
    const b = await hashPassword(password);
    expect(a).not.toEqual(b);
    expect(a).not.toContain(password);
    expect(await verifyPassword(password, a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
    expect(await verifyPassword(password, 'broken')).toBe(false);
  });
});
