import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import type { db } from '../src/prisma/db';
export async function testKnowledge(c: {
  app: INestApplication;
  client: typeof db;
  adminId: number;
  adminToken: string;
  editorToken: string;
  reviewerToken: string;
  governorateId: number;
  prefix: string;
}) {
  const { client, adminToken, editorToken, reviewerToken } = c;
  const base = `${await c.app.getUrl()}/api/v1/villages`;
  const village = await client.orm.public.Village.create({
    governorateId: c.governorateId,
    nameAr: 'قرية اختبار المعرفة ' + c.prefix,
  });
  const other = await client.orm.public.Village.create({
    governorateId: c.governorateId,
    nameAr: 'قرية أخرى ' + c.prefix,
  });
  const source = await client.orm.public.Source.create({
    title: 'Synthetic knowledge source ' + c.prefix,
    referenceText: 'QA fixture only; no factual claims',
  });
  let checks = 0;
  const call = async (
    path: string,
    status: number,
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
    assert.equal(response.status, status, JSON.stringify(result));
    checks++;
    return result;
  };
  const ids: number[] = [];
  const catalog = async (kind: string) => {
    const response = await fetch(
      `${await c.app.getUrl()}/api/v1/knowledge/${kind}?limit=1`,
    );
    assert.equal(response.status, 200);
    checks++;
    return response.json();
  };
  try {
    for (const kind of [
      'history',
      'landmarks',
      'heritage',
      'economy',
      'facilities',
    ] as const) {
      const root = `/${village.id}/knowledge/${kind}`;
      const fields = {
        title: 'Synthetic ' + kind,
        description: 'A sourced QA account <script>bad()</script>',
        sourceId: source.id,
        ...(kind === 'history'
          ? { datePrecision: 'YEAR', year: -100 }
          : kind === 'landmarks' || kind === 'facilities'
            ? {
                category: kind === 'facilities' ? 'CLINIC' : 'ARCHAEOLOGICAL',
                latitude: 32.2,
                longitude: 35.3,
              }
            : { category: kind === 'economy' ? 'CROP' : 'FOOD' }),
      };
      await call(root, 401, 'POST', fields);
      await call(root + '/manage', 401);
      await call(
        root,
        400,
        'POST',
        { ...fields, sourceId: 2147483647 },
        editorToken,
      );
      await call(root, 400, 'POST', { ...fields, title: '  ' }, editorToken);
      await call(
        root,
        400,
        'POST',
        { ...fields, description: '' },
        editorToken,
      );
      await call(
        root,
        400,
        'POST',
        { ...fields, status: 'VERIFIED' },
        editorToken,
      );
      const row = await call(root, 201, 'POST', fields, editorToken);
      ids.push(row.id);
      assert.equal(row.status, 'DRAFT');
      assert.equal((await catalog(kind)).meta.total, 0);
      assert.equal('verifiedById' in row, false);
      assert.equal((await call(root, 200)).meta.total, 0);
      assert.equal(
        (await call(root + '/manage', 200, 'GET', undefined, editorToken)).meta
          .total,
        1,
      );
      await call(
        root + '/manage?status=DRAFT',
        400,
        'GET',
        undefined,
        editorToken,
      );
      await call(root + '?limit=101', 400);
      await call(
        `/${other.id}/knowledge/${kind}/${row.id}`,
        404,
        'PUT',
        { ...fields, version: 1 },
        editorToken,
      );
      await call(
        root + '/' + row.id + '/verify',
        403,
        'POST',
        { version: 1 },
        editorToken,
      );
      await call(
        root + '/' + row.id + '/verify',
        400,
        'POST',
        {},
        reviewerToken,
      );
      await call(
        root + '/' + row.id + '/verify',
        201,
        'POST',
        { version: 1 },
        reviewerToken,
      );
      const publicRows = (await call(root, 200)).data;
      assert.equal(publicRows.length, 1);
      assert.equal(publicRows[0].source.id, source.id);
      assert.equal('verifiedById' in publicRows[0], false);
      const published = await catalog(kind);
      assert.equal(published.meta.total, 1);
      assert.equal(published.data[0].id, row.id);
      assert.equal(published.data[0].village.id, village.id);
      assert.equal(published.data[0].source.id, source.id);
      assert.equal('verifiedById' in published.data[0], false);
      await call(
        root + '/' + row.id + '/verify',
        409,
        'POST',
        { version: 2 },
        reviewerToken,
      );
      await call(
        root + '/' + row.id,
        409,
        'PUT',
        { ...fields, version: 1 },
        editorToken,
      );
      await call(
        root + '/' + row.id,
        200,
        'PUT',
        { ...fields, title: 'Updated ' + kind, version: 2 },
        editorToken,
      );
      assert.equal((await call(root, 200)).meta.total, 0);
      const stored = await client.orm.public.KnowledgeRecord.first({
        id: row.id,
      });
      assert.equal(stored?.verifiedAt, null);
      assert.equal(stored?.verifiedById, null);
      const concurrent = await Promise.all(
        [editorToken, reviewerToken].map((token) =>
          fetch(base + root + '/' + row.id, {
            method: 'PUT',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ ...fields, version: 3 }),
          }),
        ),
      );
      assert.deepEqual(
        concurrent.map((r) => r.status).sort((a, b) => a - b),
        [200, 409],
      );
      await client.transaction(async (tx) =>
        tx.execute(
          client.raw
            .sql`ALTER TABLE "public"."AuditLog" ADD CONSTRAINT qa_knowledge_audit_failure CHECK ("entityType" <> 'KnowledgeRecord') NOT VALID`
            .affectedCount()
            .build(),
        ),
      );
      try {
        await call(root, 500, 'POST', fields, editorToken);
        await call(
          root + '/' + row.id,
          500,
          'PUT',
          { ...fields, title: 'Must roll back', version: 4 },
          editorToken,
        );
        await call(
          root + '/' + row.id + '/verify',
          500,
          'POST',
          { version: 4 },
          reviewerToken,
        );
        await call(
          root + '/' + row.id,
          500,
          'DELETE',
          { version: 4 },
          adminToken,
        );
      } finally {
        await client.transaction(async (tx) =>
          tx.execute(
            client.raw
              .sql`ALTER TABLE "public"."AuditLog" DROP CONSTRAINT qa_knowledge_audit_failure`
              .affectedCount()
              .build(),
          ),
        );
      }
      const retained = await client.orm.public.KnowledgeRecord.first({
        id: row.id,
      });
      assert.equal(retained?.version, 4);
      assert.equal(retained?.status, 'DRAFT');
      assert.equal(retained?.deletedAt, null);
      assert.equal(retained?.title, fields.title);
      assert.equal(
        (
          await client.orm.public.KnowledgeRecord.where({
            villageId: village.id,
            kind,
          }).all()
        ).length,
        1,
      );
      if (kind === 'history') {
        for (const invalid of [
          { year: 0 },
          { year: new Date().getUTCFullYear() + 1 },
          { datePrecision: 'UNKNOWN', year: 1900 },
          { datePrecision: 'YEAR', year: null },
          { category: 'FOOD' },
          { latitude: 3, longitude: 4 },
        ])
          await call(root, 400, 'POST', { ...fields, ...invalid }, editorToken);
        const unknown = await call(
          root,
          201,
          'POST',
          {
            title: 'Undated account',
            description: 'No exact date in source',
            sourceId: source.id,
          },
          editorToken,
        );
        ids.push(unknown.id);
        assert.equal(unknown.datePrecision, 'UNKNOWN');
        assert.equal(unknown.year, null);
        await assert.rejects(
          client.orm.public.KnowledgeRecord.create({
            villageId: village.id,
            sourceId: source.id,
            kind: 'history',
            title: 'Invalid precision',
            description: 'Must reject null precision',
            datePrecision: null,
          }),
        );
      } else {
        await call(
          root,
          400,
          'POST',
          { ...fields, category: 'INVALID' },
          editorToken,
        );
        await call(root, 400, 'POST', { ...fields, year: 2020 }, editorToken);
        if (kind === 'landmarks' || kind === 'facilities') {
          await call(
            root,
            400,
            'POST',
            { ...fields, latitude: 91 },
            editorToken,
          );
          await call(
            root,
            400,
            'POST',
            { ...fields, longitude: null },
            editorToken,
          );
        } else
          await call(
            root,
            400,
            'POST',
            { ...fields, latitude: 1, longitude: 2 },
            editorToken,
          );
      }
      await call(
        root + '/' + row.id,
        403,
        'DELETE',
        { version: 4 },
        reviewerToken,
      );
      await call(
        root + '/' + row.id + '/verify',
        201,
        'POST',
        { version: 4 },
        adminToken,
      );
      await call(
        root + '/' + row.id,
        200,
        'DELETE',
        { version: 5 },
        adminToken,
      );
      assert.ok(
        (await client.orm.public.KnowledgeRecord.first({ id: row.id }))
          ?.deletedAt,
      );
      await call(
        root + '/' + row.id + '/verify',
        404,
        'POST',
        { version: 6 },
        reviewerToken,
      );
      const audit = await client.orm.public.AuditLog.where({
        entityType: 'KnowledgeRecord',
        entityId: row.id,
      }).all();
      assert.deepEqual(
        audit.map((a) => a.action),
        ['CREATE', 'VERIFY', 'UPDATE', 'UPDATE', 'VERIFY', 'REMOVE'],
      );
    }
    await call(`/${village.id}/knowledge/unknown`, 400);
    await call(
      `/${village.id}/knowledge/heritage/${ids[0]}`,
      404,
      'PUT',
      {
        title: 'Mismatch',
        description: 'wrong kind',
        category: 'FOOD',
        sourceId: source.id,
        version: 6,
      },
      editorToken,
    );
    await client.orm.public.Village.where({ id: village.id }).updateAll({
      deletedAt: new Date().toISOString(),
    });
    for (const kind of [
      'history',
      'landmarks',
      'heritage',
      'economy',
      'facilities',
    ]) {
      await call(`/${village.id}/knowledge/${kind}`, 404);
      await call(
        `/${village.id}/knowledge/${kind}`,
        404,
        'POST',
        {
          title: 'Removed parent',
          description: 'Should not save',
          sourceId: source.id,
          ...(kind === 'history' ? {} : { category: 'OTHER' }),
        },
        editorToken,
      );
    }
    console.log(
      `Knowledge integration passed: ${checks} HTTP checks, five collection review cycles, historical precision/BCE, category/coordinate validation, scoped identities, concurrent version conflicts, all-action audit rollback and retained removals.`,
    );
  } finally {
    const rows = await client.orm.public.KnowledgeRecord.where({
      villageId: village.id,
    }).all();
    if (rows.length)
      await client.orm.public.AuditLog.where({ entityType: 'KnowledgeRecord' })
        .where((r) => r.entityId.in(rows.map((row) => row.id)))
        .deleteAll();
    await client.orm.public.KnowledgeRecord.where({
      villageId: village.id,
    }).deleteAll();
    await client.orm.public.Village.where((r) =>
      r.id.in([village.id, other.id]),
    ).deleteAll();
    await client.orm.public.Source.where({ id: source.id }).delete();
  }
}
