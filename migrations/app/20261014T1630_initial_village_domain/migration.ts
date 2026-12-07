#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1848004f385f5665c19c815797c9363d272afbe04c6b3e84e103d8e57ded04eb/contract';
import endContract from '../../snapshots/1848004f385f5665c19c815797c9363d272afbe04c6b3e84e103d8e57ded04eb/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'AuditLog',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('after', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('before', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('entityId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('entityType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('requestId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'AuditLog_action_check_1cf7cee5',
            `"action" IN ('CREATE', 'UPDATE', 'VERIFY', 'REMOVE')`,
          ),
          checkExpression(
            'audit_entity_valid_bb99cc1a',
            '"entityId" > 0 AND length(btrim("entityType")) > 0',
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Governorate',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nameAr', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nameEn', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('governorate_name_required_2cf7d5ea', 'length(btrim("nameAr")) > 0'),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'PopulationRecord',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('deletedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('population', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('referenceYear', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sourceId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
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
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'PopulationRecord_status_check_f3432412',
            `"status" IN ('DRAFT', 'VERIFIED')`,
          ),
          checkExpression('population_nonnegative_2b892fca', 'population >= 0'),
          checkExpression(
            'population_verification_consistent_2d6d3642',
            `(status = 'DRAFT' AND "verifiedById" IS NULL AND "verifiedAt" IS NULL) OR (status = 'VERIFIED' AND "verifiedById" IS NOT NULL AND "verifiedAt" IS NOT NULL)`,
          ),
          checkExpression('population_version_positive_341aaa74', 'version > 0'),
          checkExpression('population_year_positive_26ee6167', '"referenceYear" > 0'),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Source',
        columns: [
          col('accessedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('publicationYear', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('publisher', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('referenceText', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('source_title_required_e4be2e72', 'length(btrim(title)) > 0'),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('displayName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('passwordHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('EDITOR'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('User_role_check_12b17bce', `"role" IN ('ADMIN', 'EDITOR', 'REVIEWER')`),
          checkExpression(
            'user_display_name_required_b8293a10',
            'length(btrim("displayName")) > 0',
          ),
          checkExpression(
            'user_email_normalized_7d9533be',
            'email = lower(btrim(email)) AND length(email) > 0',
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Village',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('deletedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('elevationMeters', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('governorateId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('historicalOverview', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('landAreaKm2', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('latitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('localAuthority', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('locationDescription', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('longitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('nameAr', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nameEn', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('namingOrigin', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('overviewSourceId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'village_area_positive_5e57732b',
            '"landAreaKm2" IS NULL OR "landAreaKm2" > 0',
          ),
          checkExpression(
            'village_coordinates_valid_fec3673b',
            '(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)',
          ),
          checkExpression('village_name_required_2cf7d5ea', 'length(btrim("nameAr")) > 0'),
          checkExpression(
            'village_overview_sourced_ae01d949',
            '"historicalOverview" IS NULL OR (length(btrim("historicalOverview")) > 0 AND "overviewSourceId" IS NOT NULL)',
          ),
          checkExpression('village_version_positive_341aaa74', 'version > 0'),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'VillageName',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('language', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('villageId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'VillageName_kind_check_6f95ae05',
            `"kind" IN ('ALTERNATIVE', 'TRANSLITERATION', 'FORMER', 'HISTORICAL')`,
          ),
          checkExpression('village_alias_required_370c3422', 'length(btrim(name)) > 0'),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Governorate',
        constraint: 'Governorate_nameAr_key',
        columns: ['nameAr'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_email_key',
        columns: ['email'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'VillageName',
        constraint: 'VillageName_villageId_name_kind_key',
        columns: ['villageId', 'name', 'kind'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_actorId_idx_a58f6b4b',
        columns: ['actorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_entityType_entityId_createdAt_idx_e9eb579f',
        columns: ['entityType', 'entityId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PopulationRecord',
        index: 'PopulationRecord_sourceId_idx_d92a2571',
        columns: ['sourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PopulationRecord',
        index: 'PopulationRecord_verifiedById_idx_dfd74b37',
        columns: ['verifiedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PopulationRecord',
        index: 'PopulationRecord_villageId_idx_1a08682c',
        columns: ['villageId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PopulationRecord',
        index: 'PopulationRecord_villageId_referenceYear_id_idx_5be0cd45',
        columns: ['villageId', 'referenceYear', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PopulationRecord',
        index: 'population_active_source_year_2934776b',
        columns: ['villageId', 'referenceYear', 'sourceId'],
        extras: { where: '"deletedAt" IS NULL', unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Village',
        index: 'Village_governorateId_idx_7fdc8882',
        columns: ['governorateId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Village',
        index: 'Village_governorateId_nameAr_id_idx_7a22956f',
        columns: ['governorateId', 'nameAr', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Village',
        index: 'Village_overviewSourceId_idx_c2ff3a09',
        columns: ['overviewSourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'VillageName',
        index: 'VillageName_villageId_idx_1a08682c',
        columns: ['villageId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AuditLog',
        foreignKey: {
          name: 'AuditLog_actorId_fkey',
          columns: ['actorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PopulationRecord',
        foreignKey: {
          name: 'PopulationRecord_villageId_fkey',
          columns: ['villageId'],
          references: { schema: 'public', table: 'Village', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PopulationRecord',
        foreignKey: {
          name: 'PopulationRecord_sourceId_fkey',
          columns: ['sourceId'],
          references: { schema: 'public', table: 'Source', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PopulationRecord',
        foreignKey: {
          name: 'PopulationRecord_verifiedById_fkey',
          columns: ['verifiedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Village',
        foreignKey: {
          name: 'Village_governorateId_fkey',
          columns: ['governorateId'],
          references: { schema: 'public', table: 'Governorate', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Village',
        foreignKey: {
          name: 'Village_overviewSourceId_fkey',
          columns: ['overviewSourceId'],
          references: { schema: 'public', table: 'Source', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'VillageName',
        foreignKey: {
          name: 'VillageName_villageId_fkey',
          columns: ['villageId'],
          references: { schema: 'public', table: 'Village', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
