import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import type { db } from '../src/prisma/db';

export async function testPopulation(context: {
  app: INestApplication;
  client: typeof db;
  adminId: number;
  adminToken: string;
  editorToken: string;
  reviewerToken: string;
  governorateId: number;
  prefix: string;
}) {
  const {
    app,
    client,
    adminToken,
    editorToken,
    reviewerToken,
    governorateId,
    prefix,
  } = context;
  const base = `${await app.getUrl()}/api/v1`;
  let checks = 0;
  const sourceIds: number[] = [];
  const populationIds: number[] = [];
  const village = await client.orm.public.Village.create({
    governorateId,
    nameAr: `قرية اختبار ${prefix}`,
    nameEn: `${prefix} population fixture`,
  });
  const root = `/villages/${village.id}/population`;
  const call = async (
    path: string,
    expected: number,
    method = 'GET',
    body?: unknown,
    token?: string,
  ) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json();
    assert.equal(response.status, expected, JSON.stringify(result));
    checks++;
    return result;
  };
  try {
    await call('/sources', 401, 'POST', {
      title: 'x',
      url: 'https://example.com',
    });
    await call(
      '/sources',
      400,
      'POST',
      { title: '  ', url: 'https://example.com' },
      editorToken,
    );
    await call(
      '/sources',
      400,
      'POST',
      { title: 'Missing reference' },
      editorToken,
    );
    await call(
      '/sources',
      400,
      'POST',
      { title: 'Bad URL', url: 'javascript:alert(1)' },
      editorToken,
    );
    for (let index = 0; index < 3; index++) {
      const source = await call(
        '/sources',
        201,
        'POST',
        {
          title: `${prefix} synthetic source ${index}`,
          publisher: 'Test only',
          url: 'https://example.com/qa',
          publicationYear: 2020,
        },
        editorToken,
      );
      sourceIds.push(source.id);
    }
    const draft = {
      sourceId: sourceIds[0],
      referenceYear: 2017,
      population: 0,
      notes: 'Synthetic test data, not a real population figure.',
    };
    await call(root, 401, 'POST', draft);
    await call(`${root}/manage`, 401);
    for (const invalid of [
      { population: -1 },
      { population: 1.5 },
      { referenceYear: new Date().getUTCFullYear() + 1 },
      { sourceId: 2147483647 },
      { status: 'VERIFIED' },
      { verifiedById: context.adminId },
    ]) {
      await call(root, 400, 'POST', { ...draft, ...invalid }, editorToken);
    }
    const first = await call(root, 201, 'POST', draft, editorToken);
    populationIds.push(first.id);
    assert.equal(first.status, 'DRAFT');
    assert.equal(first.population, 0);
    assert.equal('verifiedById' in first, false);
    assert.equal((await call(root, 200)).meta.total, 0);
    assert.equal(
      (await call(`${root}/manage`, 200, 'GET', undefined, editorToken)).meta
        .total,
      1,
    );
    await call(root, 409, 'POST', draft, editorToken);
    const second = await call(
      root,
      201,
      'POST',
      { ...draft, population: 17, sourceId: sourceIds[1] },
      editorToken,
    );
    populationIds.push(second.id);
    await call(
      `${root}/${first.id}/verify`,
      403,
      'POST',
      { version: 1 },
      editorToken,
    );
    await call(`${root}/${first.id}/verify`, 400, 'POST', {}, reviewerToken);
    const verified = await call(
      `${root}/${first.id}/verify`,
      201,
      'POST',
      { version: 1 },
      reviewerToken,
    );
    assert.equal(verified.status, 'VERIFIED');
    await call(
      `${root}/${second.id}/verify`,
      201,
      'POST',
      { version: 1 },
      adminToken,
    );
    const publicList = await call(root, 200);
    assert.equal(publicList.meta.total, 2);
    assert.equal(publicList.data[0].source.id, sourceIds[0]);
    assert.equal('verifiedById' in publicList.data[0], false);
    await call(
      `${root}/${first.id}`,
      409,
      'PUT',
      { ...draft, version: 1 },
      editorToken,
    );
    await call(
      `${root}/${first.id}`,
      200,
      'PUT',
      { ...draft, population: 42, version: 2 },
      editorToken,
    );
    assert.equal((await call(root, 200)).meta.total, 1);
    const stored = await client.orm.public.PopulationRecord.first({
      id: first.id,
    });
    assert.equal(stored?.verifiedById, null);
    assert.equal(stored?.verifiedAt, null);
    const beforeAudit = await client.orm.public.AuditLog.where({
      entityType: 'PopulationRecord',
      entityId: first.id,
    }).all();
    assert.equal(beforeAudit.length, 3);
    assert.ok(beforeAudit.some((row) => row.action === 'VERIFY'));
    // The parent-row lock serializes edits/approval and duplicate inserts.
    const results = await Promise.all(
      [editorToken, reviewerToken].map((token) =>
        fetch(`${base}${root}/${first.id}`, {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...draft, population: 52, version: 3 }),
        }),
      ),
    );
    assert.deepEqual(
      results.map((r) => r.status).sort((a, b) => a - b),
      [200, 409],
    );
    const concurrent = await Promise.all(
      [1, 2].map(() =>
        fetch(`${base}${root}`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${editorToken}`,
          },
          body: JSON.stringify({ ...draft, sourceId: sourceIds[2] }),
        }),
      ),
    );
    assert.deepEqual(
      concurrent.map((r) => r.status).sort((a, b) => a - b),
      [201, 409],
    );
    const inserted = await client.orm.public.PopulationRecord.first({
      villageId: village.id,
      sourceId: sourceIds[2],
    });
    assert.ok(inserted);
    populationIds.push(inserted.id);

    await client.transaction(async (tx) =>
      tx.execute(
        client.raw
          .sql`ALTER TABLE "public"."AuditLog" ADD CONSTRAINT qa_population_audit_failure CHECK ("entityType" <> 'PopulationRecord' OR action <> 'VERIFY') NOT VALID`
          .affectedCount()
          .build(),
      ),
    );
    try {
      await call(
        `${root}/${first.id}/verify`,
        500,
        'POST',
        { version: 4 },
        reviewerToken,
      );
    } finally {
      await client.transaction(async (tx) =>
        tx.execute(
          client.raw
            .sql`ALTER TABLE "public"."AuditLog" DROP CONSTRAINT qa_population_audit_failure`
            .affectedCount()
            .build(),
        ),
      );
    }
    const rolledBack = await client.orm.public.PopulationRecord.first({
      id: first.id,
    });
    assert.equal(rolledBack?.status, 'DRAFT');
    assert.equal(rolledBack?.version, 4);
    await call(
      `${root}/${first.id}`,
      403,
      'DELETE',
      { version: 4 },
      reviewerToken,
    );
    await call(
      `${root}/${first.id}`,
      200,
      'DELETE',
      { version: 4 },
      adminToken,
    );
    assert.ok(
      (await client.orm.public.PopulationRecord.first({ id: first.id }))
        ?.deletedAt,
    );
    assert.equal(
      (await call(`${root}/manage`, 200, 'GET', undefined, adminToken)).meta
        .total,
      2,
    );
    await call(
      `${root}/${first.id}/verify`,
      404,
      'POST',
      { version: 5 },
      reviewerToken,
    );
    await call(`${root}?limit=101`, 400);
    await call(`${root}?page=0`, 400);
    await call(`${root}?status=DRAFT`, 400);
    await client.orm.public.Village.where({ id: village.id }).updateAll({
      deletedAt: new Date().toISOString(),
    });
    await call(root, 404);
    await call(root, 404, 'POST', draft, editorToken);
    console.log(
      `Population/source integration passed: ${checks} HTTP checks plus conflicting sources, concurrent writes, audit rollback, reviewed-only public reads and retained removals.`,
    );
  } finally {
    await client.orm.public.AuditLog.where({ entityType: 'PopulationRecord' })
      .where((r) => r.entityId.in(populationIds))
      .deleteAll();
    await client.orm.public.PopulationRecord.where({
      villageId: village.id,
    }).deleteAll();
    await client.orm.public.Village.where({ id: village.id }).deleteAll();
    await client.orm.public.AuditLog.where({ entityType: 'Source' })
      .where((r) => r.entityId.in(sourceIds))
      .deleteAll();
    await client.orm.public.Source.where((r) => r.id.in(sourceIds)).deleteAll();
  }
}
