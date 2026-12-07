import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { db } from '../src/prisma/db.ts';

const files = [
  'village-schools.geomolg.json',
  'village-crops.pcbs-2021.json',
  'village-heritage.curated.json',
  'village-history.curated.json',
  'village-landmarks-heritage.curated.json',
];
const categories = {
  history: [],
  facilities: ['SCHOOL'],
  economy: ['CROP'],
  heritage: ['AGRICULTURAL_PRACTICE', 'TRADITION', 'CRAFT'],
  landmarks: ['ARCHAEOLOGICAL', 'NATURAL', 'RELIGIOUS', 'OTHER'],
};
type Kind = keyof typeof categories;
type Entry = {
  code: string;
  kind: Kind;
  category?: string;
  year?: number;
  title: string;
  description: string;
  source: { url: string; publisher: string; title: string };
  evidence: Record<string, string | number>;
};
const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();

try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply)
    throw new Error('Use no arguments to preview or --apply');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');
  const entries: (Entry & { snapshot: string; snapshotSha256: string })[] = [];
  for (const file of files) {
    const raw = await readFile(
      new URL(`../data/${file}`, import.meta.url),
      'utf8',
    );
    const snapshotSha256 = createHash('sha256').update(raw).digest('hex');
    const { records } = JSON.parse(raw) as { records: Entry[] };
    if (!Array.isArray(records) || !records.length)
      throw new Error(`Empty or invalid snapshot: ${file}`);
    for (const row of records) {
      if (
        !/^\d{6}$/.test(row.code) ||
        !Object.hasOwn(categories, row.kind) ||
        (row.kind === 'history'
          ? row.category !== undefined ||
            (row.year !== undefined &&
              (!Number.isInteger(row.year) ||
                row.year === 0 ||
                row.year < -2147483647 ||
                row.year > new Date().getUTCFullYear()))
          : row.year !== undefined ||
            !row.category ||
            !categories[row.kind].includes(row.category)) ||
        typeof row.title !== 'string' ||
        !normalize(row.title) ||
        row.title.length > 250 ||
        typeof row.description !== 'string' ||
        !row.description.trim() ||
        row.description.length > 12000 ||
        new URL(row.source.url).protocol !== 'https:' ||
        !row.source.title.trim() ||
        !row.source.publisher.trim()
      ) {
        throw new Error(`Invalid entry in ${file}`);
      }
      entries.push({ ...row, snapshot: file, snapshotSha256 });
    }
  }
  const key = (row: Pick<Entry, 'kind' | 'title'>) =>
    `${row.kind}:${normalize(row.title)}`;
  if (
    new Set(entries.map((row) => `${row.code}:${key(row)}`)).size !==
    entries.length
  ) {
    throw new Error('Duplicate locality, kind and title in the snapshots');
  }
  const byCode = Map.groupBy(entries, (row) => row.code);

  const villages = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710024)`
          .affectedCount()
          .build(),
      );
    const active = await tx.orm.public.Village.where({ deletedAt: null })
      .orderBy((v) => v.id.asc())
      .all();
    const refs = new Map(
      (
        await tx.orm.public.VillageReference.where({
          provider: 'PCBS_LOCALITY',
        }).all()
      ).map((r) => [r.villageId, r.externalCode]),
    );
    const sources = new Map<string, number>();
    const report = [];
    const reviewedAt = new Date().toISOString();
    for (const village of active) {
      const code = refs.get(village.id);
      const candidates = code ? (byCode.get(code) ?? []) : [];
      if (actor && candidates.length) {
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${village.id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
        if (
          !(await tx.orm.public.Village.first({
            id: village.id,
            deletedAt: null,
          }))
        ) {
          throw new Error(`Village ${village.id} changed during import; rerun`);
        }
      }
      const existing = await tx.orm.public.KnowledgeRecord.where({
        villageId: village.id,
      })
        .where((row) => row.kind.in(Object.keys(categories)))
        .all();
      const keys = new Set(
        existing.map((row) =>
          key({ kind: row.kind as Kind, title: row.title }),
        ),
      );
      const totals = {
        history: 0,
        heritage: 0,
        economy: 0,
        facilities: 0,
        landmarks: 0,
      };
      const added = { ...totals };
      for (const row of existing) {
        if (
          row.status === 'VERIFIED' &&
          !row.deletedAt &&
          Object.hasOwn(totals, row.kind)
        )
          totals[row.kind as Kind]++;
      }
      for (const row of candidates) {
        if (keys.has(key(row))) continue;
        added[row.kind]++;
        totals[row.kind]++;
        if (!actor) continue;
        const { url, title: sourceTitle, publisher } = row.source;
        let sourceId = sources.get(url);
        if (sourceId === undefined) {
          const saved = await tx.orm.public.Source.where({ url })
            .orderBy((s) => s.id.asc())
            .first();
          const source =
            saved ??
            (await tx.orm.public.Source.create({
              url,
              title: sourceTitle,
              publisher,
            }));
          sourceId = source.id;
          sources.set(url, sourceId);
          if (!saved)
            await tx.orm.public.AuditLog.create({
              actorId: actor.id,
              action: 'CREATE',
              entityType: 'Source',
              entityId: sourceId,
              after: source,
            });
        }
        const draft = await tx.orm.public.KnowledgeRecord.create({
          villageId: village.id,
          kind: row.kind,
          category: row.category,
          ...(row.kind === 'history' && {
            year: row.year,
            datePrecision: row.year === undefined ? 'UNKNOWN' : 'YEAR',
          }),
          title: row.title,
          description: row.description,
          sourceId,
          status: 'DRAFT',
        });
        const approval = {
          status: 'VERIFIED' as const,
          verifiedAt: reviewedAt,
          verifiedById: actor.id,
          version: 2,
        };
        await tx.orm.public.KnowledgeRecord.where({ id: draft.id }).updateAll(
          approval,
        );
        const evidence = {
          ...row.evidence,
          url,
          localityCode: code,
          snapshot: row.snapshot,
          snapshotSha256: row.snapshotSha256,
        };
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'CREATE',
          entityType: 'KnowledgeRecord',
          entityId: draft.id,
          after: { ...draft, evidence },
        });
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'VERIFY',
          entityType: 'KnowledgeRecord',
          entityId: draft.id,
          before: draft,
          after: { ...draft, ...approval, evidence },
        });
      }
      report.push({
        id: village.id,
        nameAr: village.nameAr,
        nameEn: village.nameEn,
        totals,
        added,
      });
    }
    return report;
  });
  console.log(
    JSON.stringify({
      mode: apply ? 'apply' : 'preview',
      candidates: entries.length,
      villages,
    }),
  );
} finally {
  await db.close();
}
