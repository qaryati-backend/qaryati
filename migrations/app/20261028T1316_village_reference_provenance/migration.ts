#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0bb4b3be541ece9d871a76f6a26c70235aa463271b0df233418a814a7136ff26/contract';
import endContract from '../../snapshots/0bb4b3be541ece9d871a76f6a26c70235aa463271b0df233418a814a7136ff26/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/1848004f385f5665c19c815797c9363d272afbe04c6b3e84e103d8e57ded04eb/contract';
import startContract from '../../snapshots/1848004f385f5665c19c815797c9363d272afbe04c6b3e84e103d8e57ded04eb/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'VillageReference',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('evidence', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('externalCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('importedById', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('provider', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('referenceYear', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sourceId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sourceType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('villageId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'village_reference_classification_valid_f6f0bcbd',
            `"sourceType" = 'RURAL' AND "referenceYear" > 0`,
          ),
          checkExpression(
            'village_reference_identity_valid_832b2d9e',
            `length(btrim(provider)) > 0 AND "externalCode" ~ '^[0-9]{6}$'`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'VillageReference',
        constraint: 'VillageReference_provider_externalCode_key',
        columns: ['provider', 'externalCode'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'VillageReference',
        constraint: 'VillageReference_provider_villageId_key',
        columns: ['provider', 'villageId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'VillageReference',
        index: 'VillageReference_importedById_idx_24dd5930',
        columns: ['importedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'VillageReference',
        index: 'VillageReference_sourceId_idx_d92a2571',
        columns: ['sourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'VillageReference',
        index: 'VillageReference_villageId_idx_1a08682c',
        columns: ['villageId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'VillageReference',
        foreignKey: {
          name: 'VillageReference_villageId_fkey',
          columns: ['villageId'],
          references: { schema: 'public', table: 'Village', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'VillageReference',
        foreignKey: {
          name: 'VillageReference_sourceId_fkey',
          columns: ['sourceId'],
          references: { schema: 'public', table: 'Source', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'VillageReference',
        foreignKey: {
          name: 'VillageReference_importedById_fkey',
          columns: ['importedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
