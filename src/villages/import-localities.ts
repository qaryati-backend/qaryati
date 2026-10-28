import { createHash } from 'node:crypto';
import type { db } from '../prisma/db';
import { GOVERNORATE_NAMES } from '../governorates/governorates.reference';

export interface LocalityEntry {
  externalCode: string;
  governorateCode: string;
  nameAr: string;
  nameEn: string;
  sourceType: 'RURAL';
  referenceYear: number;
  evidence: {
    matchMethod: 'OFFICIAL_CODE_JOIN';
    classificationPage: number;
    classificationSha256: string;
    arabicUrl: string;
    arabicSha256: string;
    arabicOriginal: string;
    englishUrl: string;
    englishSha256: string;
    englishPage: number;
  };
}
export interface LocalityDataset {
  schemaVersion: number;
  id: string;
  provider: 'PCBS_LOCALITY';
  referenceYear: number;
  checkedAt: string;
  classificationUrl: string;
  classificationSha256: string;
  scope: string;
  entries: LocalityEntry[];
}

const norm = (name: string) =>
  name
    .normalize('NFC')
    .replace(/[\u064b-\u065f\u0670\u0640]/gu, '')
    .trim()
    .replace(/\s+/gu, ' ')
    .toLowerCase();
const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function validateLocalityDataset(
  value: unknown,
): asserts value is LocalityDataset {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    value.provider !== 'PCBS_LOCALITY' ||
    value.referenceYear !== 2017 ||
    typeof value.id !== 'string' ||
    !/^pcbs-rural-localities-2017-[a-z0-9-]+$/.test(value.id) ||
    typeof value.scope !== 'string' ||
    typeof value.checkedAt !== 'string' ||
    value.classificationUrl !==
      'https://www.pcbs.gov.ps/Downloads/book2498.pdf' ||
    typeof value.classificationSha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(value.classificationSha256) ||
    !Array.isArray(value.entries) ||
    value.entries.length > 1000
  )
    throw new Error('Invalid locality manifest');
  const codes = new Set<string>();
  for (const item of value.entries) {
    if (
      !isRecord(item) ||
      typeof item.externalCode !== 'string' ||
      !/^[0-9]{6}$/.test(item.externalCode) ||
      codes.has(item.externalCode) ||
      item.governorateCode !== item.externalCode.slice(0, 2) ||
      !GOVERNORATE_NAMES.some((gov) => gov.code === item.governorateCode) ||
      item.sourceType !== 'RURAL' ||
      item.referenceYear !== 2017 ||
      typeof item.nameAr !== 'string' ||
      !/[\u0621-\u064a]/u.test(item.nameAr) ||
      typeof item.nameEn !== 'string' ||
      !/[a-zA-Z]/.test(item.nameEn) ||
      [item.nameAr, item.nameEn].some(
        (name) =>
          !name.trim() ||
          name.length > 150 ||
          /[<>\ufffd*]/u.test(name) ||
          name.split('').some((char) => char.charCodeAt(0) < 32),
      ) ||
      !isRecord(item.evidence)
    )
      throw new Error('Invalid, duplicate or unclassified locality');
    const evidence = item.evidence;
    if (
      evidence.matchMethod !== 'OFFICIAL_CODE_JOIN' ||
      evidence.classificationSha256 !== value.classificationSha256 ||
      typeof evidence.arabicUrl !== 'string' ||
      !/^https:\/\/microdata\.pcbs\.gov\.ps\/statisticsIndicatorsTables\.aspx\?lang=ar&table_id=[0-9]+$/.test(
        evidence.arabicUrl,
      ) ||
      evidence.englishUrl !==
        'https://pcbs.gov.ps/Portals/_PCBS/Class/English/Geography/localities-2017-class.pdf' ||
      !['arabicSha256', 'englishSha256'].every(
        (key) =>
          typeof evidence[key] === 'string' &&
          /^[a-f0-9]{64}$/.test(evidence[key] as string),
      ) ||
      typeof evidence.arabicOriginal !== 'string' ||
      !['classificationPage', 'englishPage'].every(
        (key) => Number.isInteger(evidence[key]) && Number(evidence[key]) > 0,
      )
    )
      throw new Error('Missing verified source evidence');
    codes.add(item.externalCode);
  }
}

export async function importLocalities(
  client: typeof db,
  actorId: number,
  input: unknown,
  apply = false,
) {
  validateLocalityDataset(input);
  const dataset = input;
  return client.transaction(async (tx) => {
    await tx.execute(
      client.raw.sql`SELECT pg_advisory_xact_lock(710018)`
        .affectedCount()
        .build(),
    );
    const actor = await tx.orm.public.User.first({ id: actorId });
    if (!actor?.isActive || actor.role !== 'ADMIN')
      throw new Error('An active administrator is required');
    const result = {
      mode: apply ? 'apply' : 'preview',
      dataset: dataset.id,
      datasetDigest: hash(dataset),
      created: [] as { id: number; code: string }[],
      planned: [] as string[],
      preserved: [] as { code: string; id: number; reason: string }[],
      held: [] as { code: string; reason: string }[],
    };
    const governorates = await tx.orm.public.Governorate.all();
    const villages = await tx.orm.public.Village.all(); // Includes removed rows: never resurrect them.
    const references = await tx.orm.public.VillageReference.where({
      provider: dataset.provider,
    }).all();
    const plans: { entry: LocalityEntry; governorateId: number }[] = [];
    for (const entry of dataset.entries) {
      const ref = references.find(
        (record) => record.externalCode === entry.externalCode,
      );
      if (ref) {
        result.preserved.push({
          code: entry.externalCode,
          id: ref.villageId,
          reason: 'Source identity already linked; existing data preserved',
        });
        continue;
      }
      const gov = GOVERNORATE_NAMES.find(
        (record) => record.code === entry.governorateCode,
      )!;
      const ar = [gov.nameAr, ...gov.aliasesAr].map(norm);
      const en = [gov.nameEn, ...gov.aliasesEn].map(norm);
      const matches = governorates.filter(
        (record) =>
          ar.includes(norm(record.nameAr)) ||
          (record.nameEn !== null && en.includes(norm(record.nameEn))),
      );
      if (matches.length !== 1) {
        result.held.push({
          code: entry.externalCode,
          reason: 'Governorate mapping missing or ambiguous',
        });
        continue;
      }
      const existing = villages.filter(
        (record) =>
          record.governorateId === matches[0].id &&
          (norm(record.nameAr) === norm(entry.nameAr) ||
            (record.nameEn !== null &&
              norm(record.nameEn) === norm(entry.nameEn))),
      );
      if (existing.length) {
        result.held.push({
          code: entry.externalCode,
          reason:
            'Matching manual or removed village requires explicit identity review; no overwrite/merge',
        });
        continue;
      }
      result.planned.push(entry.externalCode);
      plans.push({ entry, governorateId: matches[0].id });
    }
    if (!apply || !plans.length) return result;
    let source = await tx.orm.public.Source.where({
      url: dataset.classificationUrl,
    })
      .orderBy((record) => record.id.asc())
      .first();
    if (!source) {
      source = await tx.orm.public.Source.create({
        title: 'PCBS PHC 2017: Main Indicators by Locality Type',
        publisher: 'Palestinian Central Bureau of Statistics',
        url: dataset.classificationUrl,
        publicationYear: 2019,
        referenceText: dataset.scope,
      });
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'CREATE',
        entityType: 'Source',
        entityId: source.id,
        after: { id: source.id, title: source.title, url: source.url },
      });
    }
    for (const { entry, governorateId } of plans) {
      const village = await tx.orm.public.Village.create({
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        governorateId,
      });
      const evidence = {
        ...entry.evidence,
        dataset: dataset.id,
        datasetDigest: result.datasetDigest,
        scope: dataset.scope,
        checkedAt: dataset.checkedAt,
        importedNames: { nameAr: entry.nameAr, nameEn: entry.nameEn },
      };
      await tx.orm.public.VillageReference.create({
        provider: dataset.provider,
        externalCode: entry.externalCode,
        villageId: village.id,
        sourceId: source.id,
        sourceType: entry.sourceType,
        referenceYear: entry.referenceYear,
        importedById: actorId,
        evidence,
      });
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'CREATE',
        entityType: 'Village',
        entityId: village.id,
        after: {
          id: village.id,
          nameAr: village.nameAr,
          nameEn: village.nameEn,
          governorateId,
          import: {
            provider: dataset.provider,
            externalCode: entry.externalCode,
            sourceId: source.id,
            sourceType: entry.sourceType,
            referenceYear: 2017,
            ...evidence,
          },
        },
      });
      result.created.push({ id: village.id, code: entry.externalCode });
    }
    return result;
  });
}
