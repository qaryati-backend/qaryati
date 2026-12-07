import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import type { db } from '../src/prisma/db';

export async function testVillages(context: {
  app: INestApplication;
  client: typeof db;
  adminId: number;
  adminToken: string;
  editorToken: string;
  reviewerToken: string;
  governorates: [number, number];
  prefix: string;
}) {
  const {
    app,
    client,
    adminId,
    adminToken,
    editorToken,
    reviewerToken,
    governorates,
    prefix,
  } = context;
  const ids: number[] = [];
  let narrativeSourceId: number | undefined;
  let checks = 0;
  const base = `${await app.getUrl()}/api/v1/villages`;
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
  const villageA = {
    nameAr: `قرية ${prefix} أ`,
    nameEn: `${prefix} Alpha`,
    governorateId: governorates[0],
    latitude: 32.2,
    longitude: 35.3,
    localAuthority: 'Test council',
    locationDescription: 'Synthetic location for integration testing only.',
    aliases: [
      { name: `${prefix} old name`, kind: 'HISTORICAL', language: 'en' },
    ],
  };
  const villageB = {
    nameAr: villageA.nameAr,
    nameEn: `${prefix} Beta`,
    governorateId: governorates[1],
    aliases: [],
  };
  try {
    await call('', 401, 'POST', villageA);
    await call('', 400, 'POST', { ...villageA, nameAr: ' ' }, editorToken);
    await call(
      '',
      400,
      'POST',
      { ...villageA, governorateId: '1' },
      editorToken,
    );
    await call(
      '',
      400,
      'POST',
      { ...villageA, governorateId: 2147483647 },
      editorToken,
    );
    await call('', 400, 'POST', { ...villageA, longitude: null }, editorToken);
    await call('', 400, 'POST', { ...villageA, latitude: 91 }, editorToken);
    await call('', 400, 'POST', { ...villageA, landAreaKm2: 0 }, editorToken);
    await call('', 400, 'POST', { ...villageA, latitude: '32.2' }, editorToken);
    await call(
      '',
      400,
      'POST',
      { ...villageA, aliases: [villageA.aliases[0], villageA.aliases[0]] },
      editorToken,
    );
    await call(
      '',
      400,
      'POST',
      { ...villageA, aliases: [{ name: 'test', kind: 'INVALID' }] },
      editorToken,
    );
    await call(
      '',
      400,
      'POST',
      { ...villageA, aliases: [{ ...villageA.aliases[0], hidden: true }] },
      editorToken,
    );
    await call(
      '',
      400,
      'POST',
      { ...villageA, historicalOverview: 'Unsourced narrative' },
      editorToken,
    );
    const savedA = await call('', 201, 'POST', villageA, editorToken);
    ids.push(savedA.id);
    const savedB = await call('', 201, 'POST', villageB, adminToken);
    ids.push(savedB.id);
    assert.equal(savedA.version, 1);
    assert.equal(savedA.governorate.id, governorates[0]);
    assert.equal(savedA.aliases[0].name, villageA.aliases[0].name);
    const aliasSearch = await call(
      `?q=${encodeURIComponent(villageA.aliases[0].name.toUpperCase())}&limit=1`,
      200,
    );
    assert.equal(aliasSearch.meta.total, 1);
    assert.equal(aliasSearch.data[0].id, savedA.id);
    assert.equal(
      (
        await call(
          `?q=${encodeURIComponent(villageA.aliases[0].name)}&governorateId=${governorates[1]}`,
          200,
        )
      ).meta.total,
      0,
    );
    const detail = await call(`/${savedA.id}`, 200);
    assert.equal(detail.longitude, villageA.longitude);
    assert.deepEqual(
      (await call(`/${savedA.id}/nearby?radiusKm=1`, 200)).items,
      [],
    );
    await call(`/${savedA.id}/nearby?limit=51`, 400);
    await call(`/${savedB.id}/nearby`, 409);
    await call(`/${savedB.id}/elevation`, 409);
    await call('/2147483647/nearby', 404);
    await call('/2147483647/elevation', 404);
    const first = await call(
      `?q=${encodeURIComponent(prefix)}&limit=1&sort=nameEn`,
      200,
    );
    assert.equal(first.meta.total, 2);
    assert.equal(first.meta.totalPages, 2);
    assert.equal(first.data[0].id, savedA.id);
    const second = await call(
      `?q=${encodeURIComponent(prefix)}&limit=1&page=2&sort=nameEn`,
      200,
    );
    assert.equal(second.data[0].id, savedB.id);
    const filtered = await call(
      `?q=${encodeURIComponent(prefix)}&governorateId=${governorates[0]}`,
      200,
    );
    assert.equal(filtered.meta.total, 1);
    assert.equal(filtered.data[0].id, savedA.id);
    const descending = await call(
      `?q=${encodeURIComponent(prefix)}&sort=nameEn&order=desc`,
      200,
    );
    assert.equal(descending.data[0].id, savedB.id);
    assert.equal(
      (await call(`?q=${encodeURIComponent(prefix + '%')}`, 200)).meta.total,
      0,
    );
    assert.equal(
      (await call(`?q=${encodeURIComponent(villageA.nameAr)}`, 200)).meta.total,
      2,
    );
    await call('?page=0', 400);
    await call('?limit=101', 400);
    await call('?sort=wrong', 400);
    await call('?governorateId=abc', 400);
    await call('/2147483648', 400);
    await call('/2147483647', 404);
    const neighborPayload = {
      ...villageA,
      nameAr: '\u0642\u0631\u064a\u0629',
      nameEn: 'Synthetic neighbor',
      latitude: 32.201,
      aliases: [],
    };
    const neighbor = await call('', 201, 'POST', neighborPayload, adminToken);
    ids.push(neighbor.id);
    const nearby = await call(`/${savedA.id}/nearby?radiusKm=1&limit=1`, 200);
    assert.equal(nearby.items.length, 1);
    assert.equal(nearby.items[0].id, neighbor.id);
    assert.ok(nearby.items[0].distanceKm > 0 && nearby.items[0].distanceKm < 1);
    const citation = await client.orm.public.Source.create({
      title: `Synthetic narrative citation ${prefix}`,
    });
    narrativeSourceId = citation.id;
    const narrative = {
      historicalOverview: '  Synthetic sourced overview  ',
      namingOrigin: 'Synthetic sourced naming origin',
      overviewSourceId: citation.id,
    };
    await call(
      `/${neighbor.id}`,
      400,
      'PUT',
      {
        ...neighborPayload,
        version: 1,
        ...narrative,
        overviewSourceId: 2147483647,
      },
      editorToken,
    );
    const annotated = await call(
      `/${neighbor.id}`,
      200,
      'PUT',
      { ...neighborPayload, version: 1, ...narrative },
      editorToken,
    );
    assert.equal(annotated.historicalOverview, 'Synthetic sourced overview');
    assert.equal(annotated.overviewSourceId, citation.id);
    const continued = await call(
      `/${neighbor.id}`,
      200,
      'PUT',
      { ...neighborPayload, version: 2 },
      editorToken,
    );
    assert.equal(continued.namingOrigin, narrative.namingOrigin);
    const cleared = await call(
      `/${neighbor.id}`,
      200,
      'PUT',
      {
        ...neighborPayload,
        version: 3,
        historicalOverview: null,
        namingOrigin: null,
        overviewSourceId: null,
      },
      editorToken,
    );
    assert.equal(cleared.namingOrigin, null);
    assert.equal(cleared.overviewSourceId, null);
    const changedPayload = {
      ...villageA,
      latitude: null,
      longitude: null,
      version: 1,
      aliases: [
        { name: `${prefix} alternate`, kind: 'ALTERNATIVE', language: null },
      ],
    };
    await call(`/${savedA.id}`, 401, 'PUT', changedPayload);
    await call(
      `/${savedA.id}`,
      400,
      'PUT',
      { ...changedPayload, version: undefined },
      editorToken,
    );
    const changed = await call(
      `/${savedA.id}`,
      200,
      'PUT',
      changedPayload,
      editorToken,
    );
    assert.equal(changed.version, 2);
    assert.equal(changed.latitude, null);
    assert.equal(changed.longitude, null);
    assert.equal(changed.aliases.length, 1);
    assert.equal(changed.aliases[0].kind, 'ALTERNATIVE');
    await call(`/${savedA.id}`, 409, 'PUT', changedPayload, editorToken);
    const writes = await Promise.all(
      ['first', 'second'].map(async (localAuthority) => {
        const response = await fetch(`${base}/${savedA.id}`, {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${editorToken}`,
          },
          body: JSON.stringify({
            ...changedPayload,
            version: 2,
            localAuthority,
          }),
        });
        return response.status;
      }),
    );
    assert.deepEqual(
      writes.sort((a, b) => a - b),
      [200, 409],
    );
    const current = await call(`/${savedA.id}`, 200);
    assert.equal(current.version, 3);
    const { VillagesService } =
      await import('../dist/villages/villages.service.js');
    const service = app.get(VillagesService);
    const rollbackName = `قرية ${prefix} rollback`;
    await assert.rejects(
      service.create({ ...villageA, nameAr: rollbackName, aliases: [] }, -1),
    );
    assert.equal(
      await client.orm.public.Village.where({ nameAr: rollbackName }).first(),
      null,
    );
    await assert.rejects(
      service.update(savedA.id, { ...villageA, version: 3, aliases: [] }, -1),
    );
    await assert.rejects(service.remove(savedA.id, 3, -1));
    const afterRollback = await call(`/${savedA.id}`, 200);
    assert.equal(afterRollback.version, 3);
    assert.equal(afterRollback.aliases[0].name, changed.aliases[0].name);
    const reviewed = await call(
      `/${savedA.id}`,
      200,
      'PUT',
      { ...changedPayload, version: 3, localAuthority: 'Reviewed council' },
      reviewerToken,
    );
    assert.equal(reviewed.version, 4);
    await call(`/${savedA.id}`, 403, 'DELETE', { version: 4 }, editorToken);
    await call(`/${savedA.id}`, 401, 'DELETE', { version: 4 });
    await call(`/${savedA.id}`, 409, 'DELETE', { version: 3 }, adminToken);
    const removed = await call(
      `/${savedA.id}`,
      200,
      'DELETE',
      { version: 4 },
      adminToken,
    );
    assert.equal(removed.deleted, true);
    await call(`/${savedA.id}`, 404);
    await call(
      `/${savedA.id}`,
      404,
      'PUT',
      { ...changedPayload, version: 5 },
      editorToken,
    );
    await call(`/${savedA.id}`, 404, 'DELETE', { version: 5 }, adminToken);
    const remaining = await call(`?q=${encodeURIComponent(prefix)}`, 200);
    assert.equal(remaining.meta.total, 1);
    assert.equal(remaining.data[0].id, savedB.id);
    const retained = await client.orm.public.Village.first({ id: savedA.id });
    assert.ok(retained?.deletedAt);
    assert.equal(retained.version, 5);
    assert.ok(
      await client.orm.public.VillageName.where({
        villageId: savedA.id,
      }).first(),
    );
    const audit = await client.orm.public.AuditLog.where({
      entityType: 'Village',
      entityId: savedA.id,
      action: 'REMOVE',
    }).first();
    assert.ok(
      audit && audit.actorId === adminId && audit.before && audit.after,
    );
    console.log(
      `Village integration passed: ${checks} HTTP checks, concurrent-update protection, transactional audit rollback and soft-deletion retention.`,
    );
  } finally {
    for (const id of ids) {
      await client.orm.public.VillageName.where({ villageId: id }).deleteAll();
      await client.orm.public.AuditLog.where({
        entityType: 'Village',
        entityId: id,
      }).deleteAll();
      await client.orm.public.Village.where({ id }).delete();
    }
    if (narrativeSourceId !== undefined) {
      await client.orm.public.Source.where({ id: narrativeSourceId }).delete();
    }
  }
}
