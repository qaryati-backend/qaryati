import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

async function main() {
  if (
    !process.env.TEST_DATABASE_URL ||
    process.env.TEST_DATABASE_URL === process.env.DATABASE_URL
  ) {
    throw new Error(
      'Set TEST_DATABASE_URL to a separate, migrated test database',
    );
  }
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.JWT_SECRET = 'test-only-secret-not-for-production-'.repeat(2);

  // Use compiled Nest code so decorator metadata matches production execution.
  const { AppModule } = await import('../dist/app.module.js');
  const { configureApp } = await import('../dist/common/configure-app.js');
  const { db } = await import('../dist/prisma/db.js');
  const { hashPassword } = await import('../dist/auth/password.js');
  const app = await NestFactory.create(AppModule, {
    logger: ['error'],
    abortOnError: false,
  });
  configureApp(app);
  const prefix = `auth-test-${randomUUID()}`;
  const password = 'test-password-with-enough-length';
  const ids: number[] = [];
  const governorateIds: number[] = [];
  let assertions = 0;

  try {
    await app.listen(0, '127.0.0.1');
    const frontend = await fetch(await app.getUrl());
    assert.equal(frontend.status, 200);
    assert.ok((await frontend.text()).includes('Village knowledge workspace'));
    const frontendScript = await fetch(`${await app.getUrl()}/app.js`);
    assert.equal(frontendScript.status, 200);
    const base = `${await app.getUrl()}/api/v1/auth`;
    const call = async (
      path: string,
      status: number,
      body?: unknown,
      token?: string,
    ) => {
      const response = await fetch(base + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const result = await response.json();
      assert.equal(response.status, status, JSON.stringify(result));
      assertions++;
      assert.ok(!JSON.stringify(result).includes('passwordHash'));
      return result;
    };
    const bootstrapEnv = {
      ...process.env,
      BOOTSTRAP_ADMIN_EMAIL: `${prefix}-admin@example.com`,
      BOOTSTRAP_ADMIN_PASSWORD: password,
    };
    const bootstrap = spawnSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/bootstrap-admin.ts'],
      { env: bootstrapEnv, encoding: 'utf8' },
    );
    assert.equal(bootstrap.status, 0, bootstrap.stderr);
    const admin = await db.orm.public.User.where({
      email: bootstrapEnv.BOOTSTRAP_ADMIN_EMAIL,
    }).first();
    assert.ok(admin && admin.role === 'ADMIN');
    ids.push(admin.id);
    const repeatedBootstrap = spawnSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/bootstrap-admin.ts'],
      { env: bootstrapEnv, encoding: 'utf8' },
    );
    assert.equal(repeatedBootstrap.status, 1);
    const passwordHash = await hashPassword(password);
    const editor = await db.orm.public.User.create({
      email: `${prefix}-editor@example.com`,
      passwordHash,
      displayName: 'Test Editor',
      role: 'EDITOR',
    });
    ids.push(editor.id);

    await call('/me', 401);
    await call('/login', 400, { email: admin.email, password, role: 'ADMIN' });
    await call('/login', 401, { email: admin.email, password: 'wrong' });
    const adminLogin = await call('/login', 200, {
      email: ` ${admin.email.toUpperCase()} `,
      password,
    });
    const editorLogin = await call('/login', 200, {
      email: editor.email,
      password,
    });
    const governorateCall = async (
      path: string,
      status: number,
      body?: unknown,
      token?: string,
    ) => {
      const response = await fetch(
        `${await app.getUrl()}/api/v1/governorates${path}`,
        {
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            'content-type': 'application/json',
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      );
      const result = await response.json();
      assert.equal(response.status, status, JSON.stringify(result));
      assertions++;
      return result;
    };
    const governorateA = {
      nameAr: `محافظة ${prefix} أ`,
      nameEn: `${prefix} Alpha`,
    };
    const governorateB = {
      nameAr: `محافظة ${prefix} ب`,
      nameEn: `${prefix} Beta`,
    };
    await governorateCall('', 401, governorateA);
    await governorateCall('', 403, governorateA, editorLogin.accessToken);
    await governorateCall('', 400, { nameAr: '   ' }, adminLogin.accessToken);
    await governorateCall(
      '',
      400,
      { nameAr: governorateA.nameAr, nameEn: false },
      adminLogin.accessToken,
    );
    await governorateCall(
      '',
      400,
      { ...governorateA, extra: 'unexpected' },
      adminLogin.accessToken,
    );
    const savedA = await governorateCall(
      '',
      201,
      {
        nameAr: `  ${governorateA.nameAr}  `,
        nameEn: ` ${governorateA.nameEn} `,
      },
      adminLogin.accessToken,
    );
    governorateIds.push(savedA.id);
    assert.equal(savedA.nameAr, governorateA.nameAr);
    assert.equal(savedA.nameEn, governorateA.nameEn);
    const savedB = await governorateCall(
      '',
      201,
      governorateB,
      adminLogin.accessToken,
    );
    governorateIds.push(savedB.id);
    await governorateCall(
      '',
      409,
      { ...governorateA, nameAr: ` ${governorateA.nameAr} ` },
      adminLogin.accessToken,
    );
    const page1 = await governorateCall(
      `?q=${encodeURIComponent(prefix)}&limit=1&sort=nameEn&order=asc`,
      200,
    );
    assert.equal(page1.meta.total, 2);
    assert.equal(page1.meta.totalPages, 2);
    assert.equal(page1.data[0].id, savedA.id);
    const page2 = await governorateCall(
      `?q=${encodeURIComponent(prefix)}&limit=1&page=2&sort=nameEn`,
      200,
    );
    assert.equal(page2.data[0].id, savedB.id);
    const descending = await governorateCall(
      `?q=${encodeURIComponent(prefix)}&sort=nameEn&order=desc`,
      200,
    );
    assert.equal(descending.data[0].id, savedB.id);
    const arabicSearch = await governorateCall(
      `?q=${encodeURIComponent(governorateA.nameAr)}`,
      200,
    );
    assert.equal(arabicSearch.data[0].id, savedA.id);
    const literalSearch = await governorateCall(
      `?q=${encodeURIComponent(prefix + '%')}`,
      200,
    );
    assert.equal(literalSearch.meta.total, 0);
    await governorateCall('?page=0', 400);
    await governorateCall('?limit=101', 400);
    await governorateCall('?sort=invalid', 400);
    await governorateCall('?q=a&q=b', 400);
    const detail = await governorateCall(`/${savedA.id}`, 200);
    assert.equal(detail.nameAr, governorateA.nameAr);
    await governorateCall('/2147483647', 404);
    await governorateCall('/2147483648', 400);
    await governorateCall('/0', 400);
    const concurrentBody = { nameAr: `محافظة ${prefix} ج` };
    const concurrentResults = await Promise.all(
      [1, 2].map(async () => {
        const response = await fetch(
          `${await app.getUrl()}/api/v1/governorates`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${adminLogin.accessToken}`,
            },
            body: JSON.stringify(concurrentBody),
          },
        );
        const result = await response.json();
        if (response.status === 201) governorateIds.push(result.id);
        return { status: response.status, result };
      }),
    );
    assert.deepEqual(
      concurrentResults.map((result) => result.status).sort((a, b) => a - b),
      [201, 409],
    );
    assert.equal(
      concurrentResults.find((result) => result.status === 201)?.result.nameEn,
      null,
    );
    const governorateAudit = await db.orm.public.AuditLog.where({
      entityType: 'Governorate',
      entityId: savedA.id,
    }).first();
    assert.ok(governorateAudit && governorateAudit.actorId === admin.id);
    const { GovernoratesService } =
      await import('../dist/governorates/governorates.service.js');
    await assert.rejects(
      app
        .get(GovernoratesService)
        .create({ nameAr: `محافظة ${prefix} rollback` }, -1),
    );
    assert.equal(
      await db.orm.public.Governorate.where({
        nameAr: `محافظة ${prefix} rollback`,
      }).first(),
      null,
    );
    const me = await call('/me', 200, undefined, editorLogin.accessToken);
    assert.equal(me.role, 'EDITOR');
    const newUser = {
      email: `${prefix}-reviewer@example.com`,
      password,
      displayName: 'Test Reviewer',
      role: 'REVIEWER',
    };
    await call('/users', 403, newUser, editorLogin.accessToken);
    const created = await call('/users', 201, newUser, adminLogin.accessToken);
    ids.push(created.id);
    await call('/users', 409, newUser, adminLogin.accessToken);
    await call(
      '/users',
      400,
      { ...newUser, email: `${prefix}-invalid@example.com`, role: 'OWNER' },
      adminLogin.accessToken,
    );
    const stored = await db.orm.public.User.first({ id: created.id });
    assert.ok(
      stored &&
        stored.passwordHash !== password &&
        stored.passwordHash.startsWith('scrypt:'),
    );
    const audit = await db.orm.public.AuditLog.where({
      entityType: 'User',
      entityId: created.id,
    }).first();
    assert.ok(audit && audit.actorId === admin.id);
    assert.ok(!JSON.stringify(audit).includes(password));

    const jwt = app.get(JwtService);
    await call(
      '/me',
      401,
      undefined,
      await jwt.signAsync({ sub: String(admin.id) }, { expiresIn: -1 }),
    );
    await call(
      '/me',
      401,
      undefined,
      await new JwtService({ secret: 'wrong-secret' }).signAsync({
        sub: String(admin.id),
      }),
    );
    await db.orm.public.User.where({ id: admin.id }).update({ role: 'EDITOR' });
    await call(
      '/users',
      403,
      { ...newUser, email: `${prefix}-blocked@example.com` },
      adminLogin.accessToken,
    );
    await db.orm.public.User.where({ id: editor.id }).update({
      isActive: false,
    });
    await call('/me', 401, undefined, editorLogin.accessToken);
    await call('/login', 401, { email: editor.email, password });
    // Five previous validly shaped login attempts reached the handler; the next is limited.
    await call('/login', 429, { email: admin.email, password });
    console.log(
      `Auth and governorates integration passed: ${assertions} HTTP checks, concurrent duplicate prevention, persistence and audit rollback checks`,
    );
  } finally {
    // Remove only this run's synthetic accounts and their audit entries.
    for (const id of governorateIds)
      await db.orm.public.Governorate.where({ id }).delete();
    for (const id of ids.reverse()) {
      await db.orm.public.AuditLog.where({ actorId: id }).deleteAll();
    }
    for (const id of ids) await db.orm.public.User.where({ id }).delete();
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
