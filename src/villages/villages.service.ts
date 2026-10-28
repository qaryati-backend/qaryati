import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';
import type { db } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateVillageDto,
  ListVillagesDto,
  UpdateVillageDto,
} from './villages.dto';

type Reader = { orm: typeof db.orm };

@Injectable()
export class VillagesService {
  constructor(private readonly prisma: PrismaService) {}

  private validate(dto: CreateVillageDto) {
    if ((dto.latitude == null) !== (dto.longitude == null))
      throw new BadRequestException(
        'Provide both latitude and longitude, or neither',
      );
    const keys = dto.aliases.map((alias) =>
      JSON.stringify([alias.name, alias.kind]),
    );
    if (new Set(keys).size !== keys.length)
      throw new BadRequestException(
        'Duplicate alternative names of the same kind are not allowed',
      );
  }

  private fields(dto: CreateVillageDto) {
    return {
      nameAr: dto.nameAr,
      nameEn: dto.nameEn || null,
      governorateId: dto.governorateId,
      localAuthority: dto.localAuthority || null,
      locationDescription: dto.locationDescription?.trim() || null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      elevationMeters: dto.elevationMeters ?? null,
      landAreaKm2: dto.landAreaKm2 ?? null,
    };
  }

  private async checkGovernorate(reader: Reader, id: number) {
    if (!(await reader.orm.public.Governorate.first({ id })))
      throw new BadRequestException('Choose an existing governorate');
  }

  private async detail(reader: Reader, id: number) {
    const village = await reader.orm.public.Village.where({
      id,
      deletedAt: null,
    }).first();
    if (!village) throw new NotFoundException('Village not found');
    const governorate = await reader.orm.public.Governorate.first({
      id: village.governorateId,
    });
    const aliases = await reader.orm.public.VillageName.where({ villageId: id })
      .orderBy((alias) => alias.id.asc())
      .all();
    const origins = await reader.orm.public.VillageReference.where({
      villageId: id,
    })
      .select(
        'provider',
        'externalCode',
        'sourceId',
        'sourceType',
        'referenceYear',
        'evidence',
      )
      .all();
    const sources = origins.length
      ? await reader.orm.public.Source.where((row) =>
          row.id.in(origins.map((origin) => origin.sourceId)),
        )
          .select('id', 'title', 'url', 'publisher', 'publicationYear')
          .all()
      : [];
    const references = origins.map((origin) => ({
      ...origin,
      source: sources.find((source) => source.id === origin.sourceId) ?? null,
    }));
    return { ...village, governorate, aliases, references };
  }

  async findOne(id: number) {
    return this.detail(this.prisma.client, id);
  }

  async list(query: ListVillagesDto) {
    const client = this.prisma.client;
    let records = client.orm.public.Village.where({ deletedAt: null });
    if (query.governorateId)
      records = records.where({ governorateId: query.governorateId });
    if (query.q) {
      const pattern = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      records = records.where((row) =>
        or(row.nameAr.ilike(pattern), row.nameEn.ilike(pattern)),
      );
    }
    const totals = await records.aggregate((aggregate) => ({
      total: aggregate.count(),
    }));
    const rows = await records
      .orderBy([
        (row) =>
          query.order === 'asc'
            ? row[query.sort].asc({ nulls: 'last' })
            : row[query.sort].desc({ nulls: 'last' }),
        (row) => row.id.asc(),
      ])
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
      .all();
    const ids = rows.map((row) => row.id);
    // Fetch related data in batches, not one query for each village.
    const governorates = ids.length
      ? await client.orm.public.Governorate.where((row) =>
          row.id.in([...new Set(rows.map((village) => village.governorateId))]),
        ).all()
      : [];
    const aliases = ids.length
      ? await client.orm.public.VillageName.where((row) =>
          row.villageId.in(ids),
        )
          .orderBy((row) => row.id.asc())
          .all()
      : [];
    return {
      data: rows.map((row) => ({
        ...row,
        governorate:
          governorates.find(
            (governorate) => governorate.id === row.governorateId,
          ) ?? null,
        aliases: aliases.filter((alias) => alias.villageId === row.id),
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total: Number(totals.total),
        totalPages: Math.ceil(Number(totals.total) / query.limit),
      },
    };
  }

  async create(dto: CreateVillageDto, actorId: number) {
    this.validate(dto);
    return this.prisma.client.transaction(async (tx) => {
      await this.checkGovernorate(tx, dto.governorateId);
      const record = await tx.orm.public.Village.create(this.fields(dto));
      for (const alias of dto.aliases)
        await tx.orm.public.VillageName.create({
          villageId: record.id,
          name: alias.name,
          kind: alias.kind,
          language: alias.language ?? null,
        });
      const after = await this.detail(tx, record.id);
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'CREATE',
        entityType: 'Village',
        entityId: record.id,
        after,
      });
      return after;
    });
  }

  async update(id: number, dto: UpdateVillageDto, actorId: number) {
    this.validate(dto);
    const client = this.prisma.client;
    return client.transaction(async (tx) => {
      // Parameterized native SQL locks exactly this row until the transaction commits.
      await tx.execute(
        client.raw
          .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
          .affectedCount()
          .build(),
      );
      const before = await this.detail(tx, id);
      if (before.version !== dto.version)
        throw new ConflictException(
          'This village was changed by someone else. Reload its details before saving.',
        );
      await this.checkGovernorate(tx, dto.governorateId);
      await tx.orm.public.Village.where({ id, version: dto.version }).updateAll(
        { ...this.fields(dto), version: dto.version + 1 },
      );
      await tx.orm.public.VillageName.where({ villageId: id }).deleteAll();
      for (const alias of dto.aliases)
        await tx.orm.public.VillageName.create({
          villageId: id,
          name: alias.name,
          kind: alias.kind,
          language: alias.language ?? null,
        });
      const after = await this.detail(tx, id);
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'UPDATE',
        entityType: 'Village',
        entityId: id,
        before,
        after,
      });
      return after;
    });
  }

  async remove(id: number, version: number, actorId: number) {
    const client = this.prisma.client;
    return client.transaction(async (tx) => {
      await tx.execute(
        client.raw
          .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
          .affectedCount()
          .build(),
      );
      const before = await this.detail(tx, id);
      if (before.version !== version)
        throw new ConflictException(
          'This village was changed by someone else. Reload its details before removing.',
        );
      const deletedAt = new Date().toISOString();
      await tx.orm.public.Village.where({ id, version }).updateAll({
        deletedAt,
        version: version + 1,
      });
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'REMOVE',
        entityType: 'Village',
        entityId: id,
        before,
        after: { ...before, deletedAt, version: version + 1 },
      });
      return { id, deleted: true };
    });
  }
}
