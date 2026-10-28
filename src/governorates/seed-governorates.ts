import type { db } from '../prisma/db';
import {
  GOVERNORATE_NAMES,
  GOVERNORATE_REFERENCE,
} from './governorates.reference';

const normalizeName = (value: string) =>
  value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();

/** Operator-only import; database credentials and an active admin actor are required. */
export async function seedGovernorates(
  client: typeof db,
  actorId: number,
  apply = false,
) {
  return client.transaction(async (tx) => {
    await tx.execute(
      client.raw.sql`SELECT pg_advisory_xact_lock(710015)`
        .affectedCount()
        .build(),
    );
    const actor = await tx.orm.public.User.first({ id: actorId });
    if (!actor?.isActive || actor.role !== 'ADMIN')
      throw new Error('An active administrator is required');
    const existing = await tx.orm.public.Governorate.all();
    const result = {
      mode: apply ? 'apply' : 'preview',
      dataset: GOVERNORATE_REFERENCE.id,
      added: [] as {
        id: number;
        code: string;
        nameAr: string;
        nameEn: string;
      }[],
      planned: [] as string[],
      preserved: [] as { code: string; ids: number[]; reason: string }[],
    };
    for (const entry of GOVERNORATE_NAMES) {
      const arabicNames = [entry.nameAr, ...entry.aliasesAr].map(normalizeName);
      const englishNames = [entry.nameEn, ...entry.aliasesEn].map(
        normalizeName,
      );
      const matches = existing.filter(
        (record) =>
          arabicNames.includes(normalizeName(record.nameAr)) ||
          (record.nameEn !== null &&
            englishNames.includes(normalizeName(record.nameEn))),
      );
      if (matches.length) {
        result.preserved.push({
          code: entry.code,
          ids: matches.map((record) => record.id),
          reason:
            matches.length > 1
              ? 'Multiple matching records: manual review required'
              : matches[0].nameAr === entry.nameAr &&
                  matches[0].nameEn === entry.nameEn
                ? 'Already present'
                : 'Existing names preserved: review spelling or missing translation',
        });
        continue;
      }
      if (!apply) {
        result.planned.push(entry.nameEn);
        continue;
      }
      const record = await tx.orm.public.Governorate.create({
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
      });
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'CREATE',
        entityType: 'Governorate',
        entityId: record.id,
        after: {
          id: record.id,
          nameAr: record.nameAr,
          nameEn: record.nameEn,
          import: {
            dataset: GOVERNORATE_REFERENCE.id,
            code: entry.code,
            publisher: GOVERNORATE_REFERENCE.publisher,
            sources: [...GOVERNORATE_REFERENCE.sources],
            checkedAt: GOVERNORATE_REFERENCE.checkedAt,
            mode: 'operator-reference-import',
          },
        },
      });
      result.added.push({
        id: record.id,
        code: entry.code,
        nameAr: record.nameAr,
        nameEn: entry.nameEn,
      });
    }
    return result;
  });
}
