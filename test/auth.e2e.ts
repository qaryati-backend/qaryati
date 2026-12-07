import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { testVillages } from './villages.scenarios';
import { testLocalityImport } from './locality-import.scenarios';
import { testPopulation } from './population.scenarios';
import { testKnowledge } from './knowledge.scenarios';

async function main() {
  if (
    !process.env.TEST_DATABASE_URL ||
    process.env.TEST_DATABASE_URL === process.env.DATABASE_URL
  ) {
    throw new Error(
      'Set TEST_DATABASE_URL to a separate, migrated test database',
    );
  }
  // Different credentials/query strings must not disguise the application DB as a test DB.
  if (
    new URL(process.env.TEST_DATABASE_URL).pathname ===
    new URL(process.env.DATABASE_URL!).pathname
  ) {
    throw new Error(
      'TEST_DATABASE_URL must use a different database name, not only different credentials or query parameters',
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
    const auditCall = async (query: string, status: number, token?: string) => {
      const response = await fetch(
        `${await app.getUrl()}/api/v1/audit${query}`,
        {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        },
      );
      const result = await response.json();
      assert.equal(response.status, status, JSON.stringify(result));
      assertions++;
      return result;
    };
    await auditCall('', 401);
    await auditCall('', 403, editorLogin.accessToken);
    await auditCall('?limit=0', 400, adminLogin.accessToken);
    const auditPage = await auditCall('?limit=1', 200, adminLogin.accessToken);
    assert.equal(auditPage.meta.limit, 1);
    assert.equal(auditPage.data.length, 1);
    assert.deepEqual(Object.keys(auditPage.data[0]).sort(), [
      'action',
      'actorId',
      'createdAt',
      'entityId',
      'entityType',
      'id',
    ]);
    const nextAuditPage = await auditCall(
      '?page=2&limit=1',
      200,
      adminLogin.accessToken,
    );
    assert.equal(nextAuditPage.meta.page, 2);
    if (nextAuditPage.data.length)
      assert.ok(nextAuditPage.data[0].id < auditPage.data[0].id);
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
    // Reference import: preserve manual data, preview without writes, serialize repeats.
    const { seedGovernorates } =
      await import('../dist/governorates/seed-governorates.js');
    const { GOVERNORATE_REFERENCE } =
      await import('../dist/governorates/governorates.reference.js');
    const existingTubas = await db.orm.public.Governorate.create({
      nameAr: 'طوباس',
      nameEn: 'Manual translation',
    });
    governorateIds.push(existingTubas.id);
    const existingNablus = await db.orm.public.Governorate.create({
      nameAr: 'نابلس',
      nameEn: null,
    });
    governorateIds.push(existingNablus.id);
    const beforePreview = await db.orm.public.Governorate.orderBy((row) =>
      row.id.asc(),
    ).all();
    const preview = await seedGovernorates(db, admin.id);
    assert.equal(preview.mode, 'preview');
    assert.equal(preview.added.length, 0);
    assert.equal(preview.planned.length, 14);
    assert.equal(preview.preserved.length, 2);
    assert.deepEqual(
      await db.orm.public.Governorate.orderBy((row) => row.id.asc()).all(),
      beforePreview,
    );
    await assert.rejects(seedGovernorates(db, editor.id, true));
    await assert.rejects(seedGovernorates(db, -1, true));
    const imports = await Promise.all([
      seedGovernorates(db, admin.id, true),
      seedGovernorates(db, admin.id, true),
    ]);
    for (const imported of imports)
      governorateIds.push(...imported.added.map((record) => record.id));
    assert.deepEqual(
      imports.map((imported) => imported.added.length).sort((a, b) => a - b),
      [0, 14],
    );
    assert.equal(
      (await db.orm.public.Governorate.first({ id: existingTubas.id }))?.nameEn,
      'Manual translation',
    );
    assert.equal(
      (await db.orm.public.Governorate.first({ id: existingNablus.id }))
        ?.nameEn,
      null,
    );
    assert.equal(
      (await db.orm.public.Governorate.first({ id: savedA.id }))?.nameAr,
      governorateA.nameAr,
    );
    for (const imported of imports) {
      for (const record of imported.added) {
        const auditEntry = await db.orm.public.AuditLog.where({
          entityType: 'Governorate',
          entityId: record.id,
        }).first();
        assert.ok(auditEntry && auditEntry.actorId === admin.id);
        assert.ok(
          JSON.stringify(auditEntry.after).includes(GOVERNORATE_REFERENCE.id),
        );
        assert.ok(
          JSON.stringify(auditEntry.after).includes(
            GOVERNORATE_REFERENCE.sources[0],
          ),
        );
      }
    }
    const repeatImport = await seedGovernorates(db, admin.id, true);
    assert.equal(repeatImport.added.length, 0);
    assert.equal(repeatImport.preserved.length, 16);
    const operatorPreview = spawnSync(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', 'scripts/seed-governorates.mts'],
      {
        env: { ...process.env, SEED_ADMIN_EMAIL: admin.email },
        encoding: 'utf8',
      },
    );
    assert.equal(operatorPreview.status, 0, operatorPreview.stderr);
    assert.equal(JSON.parse(operatorPreview.stdout).mode, 'preview');
    const unauthorizedImport = spawnSync(
      process.execPath,
      [
        'node_modules/tsx/dist/cli.mjs',
        'scripts/seed-governorates.mts',
        '--apply',
      ],
      {
        env: { ...process.env, SEED_ADMIN_EMAIL: editor.email },
        encoding: 'utf8',
      },
    );
    assert.equal(unauthorizedImport.status, 1);
    await testLocalityImport(app, db, admin.id, editor.id);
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

    const { AuthService: VillageAuthService } =
      await import('../dist/auth/auth.service.js');
    const reviewerLogin = await app
      .get(VillageAuthService)
      .login({ email: newUser.email, password });
    await testVillages({
      app,
      client: db,
      adminId: admin.id,
      adminToken: adminLogin.accessToken,
      editorToken: editorLogin.accessToken,
      reviewerToken: reviewerLogin.accessToken,
      governorates: [savedA.id, savedB.id],
      prefix,
    });
    await testPopulation({
      app,
      client: db,
      adminId: admin.id,
      adminToken: adminLogin.accessToken,
      editorToken: editorLogin.accessToken,
      reviewerToken: reviewerLogin.accessToken,
      governorateId: savedA.id,
      prefix,
    });
    await testKnowledge({
      app,
      client: db,
      adminId: admin.id,
      adminToken: adminLogin.accessToken,
      editorToken: editorLogin.accessToken,
      reviewerToken: reviewerLogin.accessToken,
      governorateId: savedA.id,
      prefix,
    });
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
    const { AuthService } = await import('../dist/auth/auth.service.js');
    const { resetAdminPassword } =
      await import('../dist/auth/reset-admin-password.js');
    await assert.rejects(
      resetAdminPassword(db, editor.email, 'new-test-password-only'),
    );
    await assert.rejects(resetAdminPassword(db, admin.email, 'short'));
    await assert.rejects(
      resetAdminPassword(
        db,
        `${prefix}-absent@example.com`,
        'new-test-password-only',
      ),
    );
    const resetPassword = 'new-test-password-only';
    const resetResult = spawnSync(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', 'scripts/reset-admin-password.mts'],
      {
        env: {
          ...process.env,
          RESET_ACCOUNT_EMAIL: admin.email,
          RESET_ACCOUNT_PASSWORD: resetPassword,
        },
        encoding: 'utf8',
      },
    );
    assert.equal(resetResult.status, 0, resetResult.stderr);
    assert.ok(!resetResult.stdout.includes(resetPassword));
    const updatedAdmin = await db.orm.public.User.first({ id: admin.id });
    assert.ok(
      updatedAdmin &&
        updatedAdmin.email === admin.email &&
        updatedAdmin.role === 'ADMIN' &&
        updatedAdmin.isActive,
    );
    await assert.rejects(
      app.get(AuthService).login({ email: admin.email, password }),
    );
    const resetLogin = await app
      .get(AuthService)
      .login({ email: admin.email, password: resetPassword });
    await call('/me', 401, undefined, adminLogin.accessToken);
    await call('/me', 200, undefined, resetLogin.accessToken);
    const recoveryAudit = await db.orm.public.AuditLog.where({
      entityType: 'User',
      entityId: admin.id,
      action: 'UPDATE',
    }).first();
    assert.ok(
      recoveryAudit &&
        JSON.stringify(recoveryAudit.after).includes('operator-local-recovery'),
    );
    assert.ok(!JSON.stringify(recoveryAudit).includes(resetPassword));
    assert.ok(!JSON.stringify(recoveryAudit).includes('passwordHash'));
    await db.orm.public.User.where({ id: admin.id }).update({ role: 'EDITOR' });
    await call(
      '/users',
      403,
      { ...newUser, email: `${prefix}-blocked@example.com` },
      resetLogin.accessToken,
    );
    await db.orm.public.User.where({ id: editor.id }).update({
      isActive: false,
    });
    await call('/me', 401, undefined, editorLogin.accessToken);
    await call('/login', 401, { email: editor.email, password });
    // Five previous validly shaped login attempts reached the handler; the next is limited.
    await call('/login', 429, { email: admin.email, password });
    console.log(
      `Auth and governorates integration passed: ${assertions} HTTP checks, reference-import checks, administrator recovery, old-token invalidation and audit rollback checks`,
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
