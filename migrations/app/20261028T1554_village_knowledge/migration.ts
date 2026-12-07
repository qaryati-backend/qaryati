#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0bb4b3be541ece9d871a76f6a26c70235aa463271b0df233418a814a7136ff26/contract';
import startContract from '../../snapshots/0bb4b3be541ece9d871a76f6a26c70235aa463271b0df233418a814a7136ff26/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/50a0ac6a274a22655b34865b07be2abdf765a50e495d2384d64cc57af2758af9/contract';
import endContract from '../../snapshots/50a0ac6a274a22655b34865b07be2abdf765a50e495d2384d64cc57af2758af9/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'KnowledgeRecord',
        columns: [
          col('category', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('datePrecision', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('deletedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('latitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('longitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('sourceId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('verifiedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('verifiedById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('villageId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('year', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'KnowledgeRecord_status_check_f3432412',
            `"status" IN ('DRAFT', 'VERIFIED')`,
          ),
          checkExpression(
            'knowledge_coordinates_valid_fec3673b',
            '(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)',
          ),
          checkExpression(
            'knowledge_identity_valid_eac94dd1',
            "kind IN ('history', 'landmarks', 'heritage') AND length(btrim(title)) > 0 AND length(btrim(description)) > 0",
          ),
          checkExpression(
            'knowledge_kind_fields_valid_5fffce9b',
            `(kind = 'history' AND "datePrecision" IS NOT NULL AND category IS NULL AND latitude IS NULL AND longitude IS NULL AND (("datePrecision" = 'UNKNOWN' AND year IS NULL) OR ("datePrecision" = 'YEAR' AND year IS NOT NULL AND year <> 0))) OR (kind = 'landmarks' AND year IS NULL AND "datePrecision" IS NULL AND category IS NOT NULL AND category IN ('RELIGIOUS', 'ARCHAEOLOGICAL', 'HISTORIC_BUILDING', 'NATURAL', 'OTHER')) OR (kind = 'heritage' AND year IS NULL AND "datePrecision" IS NULL AND latitude IS NULL AND longitude IS NULL AND category IS NOT NULL AND category IN ('CRAFT', 'FOOD', 'TRADITION', 'AGRICULTURAL_PRACTICE', 'OTHER'))`,
          ),
          checkExpression(
            'knowledge_review_valid_db48e20c',
            `version > 0 AND ((status = 'DRAFT' AND "verifiedById" IS NULL AND "verifiedAt" IS NULL) OR (status = 'VERIFIED' AND "verifiedById" IS NOT NULL AND "verifiedAt" IS NOT NULL))`,
          ),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'KnowledgeRecord',
        index: 'KnowledgeRecord_sourceId_idx_d92a2571',
        columns: ['sourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'KnowledgeRecord',
        index: 'KnowledgeRecord_verifiedById_idx_dfd74b37',
        columns: ['verifiedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'KnowledgeRecord',
        index: 'KnowledgeRecord_villageId_idx_1a08682c',
        columns: ['villageId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'KnowledgeRecord',
        index: 'KnowledgeRecord_villageId_kind_status_id_idx_41b2b280',
        columns: ['villageId', 'kind', 'status', 'id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'KnowledgeRecord',
        foreignKey: {
          name: 'KnowledgeRecord_villageId_fkey',
          columns: ['villageId'],
          references: { schema: 'public', table: 'Village', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'KnowledgeRecord',
        foreignKey: {
          name: 'KnowledgeRecord_sourceId_fkey',
          columns: ['sourceId'],
          references: { schema: 'public', table: 'Source', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'KnowledgeRecord',
        foreignKey: {
          name: 'KnowledgeRecord_verifiedById_fkey',
          columns: ['verifiedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
