import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { INestApplication } from '@nestjs/common';
import type { db } from '../src/prisma/db';

export async function testLocalityImport(
  app: INestApplication,
  client: typeof db,
  adminId: number,
  editorId: number,
) {
  const { importLocalities, validateLocalityDataset } =
    await import('../dist/villages/import-localities.js');
  const { VillagesService } =
    await import('../dist/villages/villages.service.js');
  const full: unknown = JSON.parse(
    await readFile('data/pcbs-rural-localities-2017.matched.json', 'utf8'),
  );
  validateLocalityDataset(full);
  const entries = full.entries
    .filter((entry) => entry.governorateCode === '01')
    .slice(0, 5);
  assert.equal(entries.length, 5);
  const fixture = { ...full, entries };
  const gov = await client.orm.public.Governorate.where({
    nameAr: 'جنين',
  }).first();
  assert.ok(gov);
  const beforeSources = await client.orm.public.Source.all();
  const ids: number[] = [];
  try {
    for (const index of [1, 2]) {
      const manual = await client.orm.public.Village.create({
        nameAr: entries[index].nameAr,
        nameEn: entries[index].nameEn,
        governorateId: gov.id,
        ...(index === 2 ? { deletedAt: new Date().toISOString() } : {}),
      });
      ids.push(manual.id);
    }
    const preview = await importLocalities(client, adminId, fixture);
    assert.equal(preview.planned.length, 3);
    assert.equal(preview.held.length, 2);
    assert.equal(preview.created.length, 0);
    assert.equal(
      (await client.orm.public.Source.all()).length,
      beforeSources.length,
    );
    assert.equal((await client.orm.public.VillageReference.all()).length, 0);
    await assert.rejects(importLocalities(client, editorId, fixture, true));
    await assert.rejects(
      importLocalities(
        client,
        adminId,
        { ...fixture, entries: [entries[0], entries[0]] },
        true,
      ),
    );
    await assert.rejects(
      importLocalities(
        client,
        adminId,
        { ...fixture, entries: [{ ...entries[0], sourceType: 'URBAN' }] },
        true,
      ),
    );
    await assert.rejects(
      importLocalities(
        client,
        adminId,
        { ...fixture, entries: [{ ...entries[0], evidence: {} }] },
        true,
      ),
    );
    // A database fault proves that village, reference, source and audit cannot commit partially.
    await client.transaction(async (tx) => {
      await tx.execute(
        client.raw
          .sql`ALTER TABLE "public"."AuditLog" DROP CONSTRAINT IF EXISTS qa_import_audit_failure`
          .affectedCount()
          .build(),
      );
      await tx.execute(
        client.raw
          .sql`ALTER TABLE "public"."AuditLog" ADD CONSTRAINT qa_import_audit_failure CHECK (NOT ("entityType" = 'Village' AND action = 'CREATE')) NOT VALID`
          .affectedCount()
          .build(),
      );
    });
    try {
      await assert.rejects(importLocalities(client, adminId, fixture, true));
    } finally {
      await client.transaction(async (tx) =>
        tx.execute(
          client.raw
            .sql`ALTER TABLE "public"."AuditLog" DROP CONSTRAINT qa_import_audit_failure`
            .affectedCount()
            .build(),
        ),
      );
    }
    assert.equal((await client.orm.public.VillageReference.all()).length, 0);
    assert.equal(
      (await client.orm.public.Source.all()).length,
      beforeSources.length,
    );
    const results = await Promise.all([
      importLocalities(client, adminId, fixture, true),
      importLocalities(client, adminId, fixture, true),
    ]);
    for (const result of results)
      ids.push(...result.created.map((record) => record.id));
    assert.deepEqual(
      results.map((result) => result.created.length).sort((a, b) => a - b),
      [0, 3],
    );
    const created = results.find((result) => result.created.length)!.created;
    const first = created.find(
      (record) => record.code === entries[0].externalCode,
    )!;
    const origin = await client.orm.public.VillageReference.where({
      provider: 'PCBS_LOCALITY',
      externalCode: entries[0].externalCode,
    }).first();
    assert.ok(origin);
    await assert.rejects(
      client.orm.public.VillageReference.create({
        provider: 'PCBS_LOCALITY',
        externalCode: entries[0].externalCode,
        villageId: ids[0],
        sourceId: origin.sourceId,
        sourceType: 'RURAL',
        referenceYear: 2017,
        importedById: adminId,
        evidence: { duplicate: true },
      }),
    );
    const detailResponse = await fetch(
      `${await app.getUrl()}/api/v1/villages/${first.id}`,
    );
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.equal(detail.references[0].externalCode, entries[0].externalCode);
    assert.equal(detail.references[0].referenceYear, 2017);
    assert.equal(detail.references[0].source.url, full.classificationUrl);
    assert.ok(!JSON.stringify(detail.references).includes('importedById'));
    const service = app.get(VillagesService);
    await service.update(
      first.id,
      {
        nameAr: 'اسم معدل يدويا',
        nameEn: 'Edited after official import',
        governorateId: gov.id,
        aliases: [],
        version: 1,
      },
      adminId,
    );
    await service.remove(created[1].id, 1, adminId);
    const repeat = await importLocalities(client, adminId, fixture, true);
    assert.equal(repeat.created.length, 0);
    assert.equal(repeat.preserved.length, 3);
    assert.equal(repeat.held.length, 2);
    assert.equal(
      (await client.orm.public.Village.first({ id: first.id }))?.nameEn,
      'Edited after official import',
    );
    assert.ok(
      (await client.orm.public.Village.first({ id: created[1].id }))?.deletedAt,
    );
    assert.ok(
      (await client.orm.public.Village.first({ id: ids[1] }))?.deletedAt,
    );
    const audit = await client.orm.public.AuditLog.where({
      entityType: 'Village',
      entityId: first.id,
      action: 'CREATE',
    }).first();
    assert.ok(
      audit &&
        audit.actorId === adminId &&
        JSON.stringify(audit.after).includes(full.classificationSha256),
    );
    const sourceAudit = await client.orm.public.AuditLog.where({
      entityType: 'Source',
      entityId: origin.sourceId,
      action: 'CREATE',
    }).first();
    assert.ok(sourceAudit);
    console.log(
      'Locality import integration passed: official-code validation, dry-run, admin permission, database uniqueness, fault rollback, concurrent idempotency, manual/removed preservation and public source metadata.',
    );
  } finally {
    for (const id of ids) {
      await client.orm.public.VillageReference.where({
        villageId: id,
      }).deleteAll();
      await client.orm.public.VillageName.where({ villageId: id }).deleteAll();
      await client.orm.public.AuditLog.where({
        entityType: 'Village',
        entityId: id,
      }).deleteAll();
      await client.orm.public.Village.where({ id }).delete();
    }
    for (const source of await client.orm.public.Source.all())
      if (!beforeSources.some((record) => record.id === source.id)) {
        await client.orm.public.AuditLog.where({
          entityType: 'Source',
          entityId: source.id,
        }).deleteAll();
        await client.orm.public.Source.where({ id: source.id }).delete();
      }
  }
}
