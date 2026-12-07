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
  NearbyVillagesDto,
  UpdateVillageDto,
} from './villages.dto';
import { ElevationProvider } from './elevation.provider';

type Reader = { orm: typeof db.orm };

@Injectable()
export class VillagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly elevationProvider: ElevationProvider,
  ) {}

  private async coordinates(id: number) {
    const village = await this.prisma.client.orm.public.Village.where({
      id,
      deletedAt: null,
    })
      .select('latitude', 'longitude')
      .first();
    if (!village) throw new NotFoundException('Village not found');
    const { latitude, longitude } = village;
    if (latitude === null || longitude === null) {
      throw new ConflictException('Village coordinates are unavailable');
    }
    return { latitude, longitude };
  }

  async elevation(id: number) {
    const coordinates = await this.coordinates(id);
    return {
      villageId: id,
      ...coordinates,
      ...(await this.elevationProvider.lookup(
        coordinates.latitude,
        coordinates.longitude,
      )),
    };
  }

  async nearby(id: number, query: NearbyVillagesDto) {
    const origin = await this.coordinates(id);
    const radians = Math.PI / 180;
    const candidates = await this.prisma.client.orm.public.Village.where({
      deletedAt: null,
    })
      .select('id', 'nameAr', 'nameEn', 'latitude', 'longitude')
      .all();
    const items = candidates.flatMap(
      ({ id: candidateId, nameAr, nameEn, latitude, longitude }) => {
        if (candidateId === id || latitude === null || longitude === null)
          return [];
        const haversine =
          Math.sin(((latitude - origin.latitude) * radians) / 2) ** 2 +
          Math.cos(origin.latitude * radians) *
            Math.cos(latitude * radians) *
            Math.sin(((longitude - origin.longitude) * radians) / 2) ** 2;
        const distanceKm = 12742 * Math.asin(Math.sqrt(Math.min(1, haversine)));
        return distanceKm <= query.radiusKm
          ? [{ id: candidateId, nameAr, nameEn, distanceKm }]
          : [];
      },
    );
    items.sort((a, b) => a.distanceKm - b.distanceKm || a.id - b.id);
    return {
      villageId: id,
      radiusKm: query.radiusKm,
      items: items.slice(0, query.limit),
    };
  }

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
    const governorate = await reader.orm.public.Governorate.first({ id });
    if (!governorate)
      throw new BadRequestException('Choose an existing governorate');
    return governorate;
  }

  private async narrativeFields(reader: Reader, dto: CreateVillageDto) {
    const { historicalOverview, namingOrigin, overviewSourceId } = dto;
    if (
      historicalOverview === undefined &&
      namingOrigin === undefined &&
      overviewSourceId === undefined
    ) {
      return {};
    }
    if (
      historicalOverview === undefined ||
      namingOrigin === undefined ||
      overviewSourceId === undefined
    ) {
      throw new BadRequestException(
        'Provide all three narrative fields; use null for absent values',
      );
    }
    if (
      Boolean(historicalOverview || namingOrigin) !==
      (overviewSourceId !== null)
    ) {
      throw new BadRequestException(
        'Provide an overview source for narrative text, or clear all three fields',
      );
    }
    if (
      overviewSourceId !== null &&
      !(await reader.orm.public.Source.first({ id: overviewSourceId }))
    ) {
      throw new BadRequestException('Choose an existing overview source');
    }
    return { historicalOverview, namingOrigin, overviewSourceId };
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
    const sourceIds = origins.map((origin) => origin.sourceId);
    if (village.overviewSourceId !== null)
      sourceIds.push(village.overviewSourceId);
    const sources = sourceIds.length
      ? await reader.orm.public.Source.where((row) => row.id.in(sourceIds))
          .select('id', 'title', 'url', 'publisher', 'publicationYear')
          .all()
      : [];
    const references = origins.map((origin) => ({
      ...origin,
      source: sources.find((source) => source.id === origin.sourceId) ?? null,
    }));
    const overviewSource =
      sources.find((source) => source.id === village.overviewSourceId) ?? null;
    return { ...village, governorate, aliases, references, overviewSource };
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
      const matches = await client.orm.public.VillageName.where((alias) =>
        alias.name.ilike(pattern),
      )
        .select('villageId')
        .all();
      const villageIds = [...new Set(matches.map((alias) => alias.villageId))];
      records = records.where((row) =>
        villageIds.length
          ? or(
              row.nameAr.ilike(pattern),
              row.nameEn.ilike(pattern),
              row.id.in(villageIds),
            )
          : or(row.nameAr.ilike(pattern), row.nameEn.ilike(pattern)),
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
      const governorate = await this.checkGovernorate(tx, dto.governorateId);
      const narrative = await this.narrativeFields(tx, dto);
      const record = await tx.orm.public.Village.create({
        ...this.fields(dto),
        ...narrative,
      });
      const aliases = [];
      for (const alias of dto.aliases) {
        aliases.push(
          await tx.orm.public.VillageName.create({
            villageId: record.id,
            name: alias.name,
            kind: alias.kind,
            language: alias.language ?? null,
          }),
        );
      }
      const overviewSource =
        record.overviewSourceId === null
          ? null
          : await tx.orm.public.Source.where({ id: record.overviewSourceId })
              .select('id', 'title', 'url', 'publisher', 'publicationYear')
              .first();
      const after = {
        ...record,
        governorate,
        aliases,
        references: [],
        overviewSource,
      };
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
      const narrative = await this.narrativeFields(tx, dto);
      await tx.orm.public.Village.where({ id, version: dto.version }).updateAll(
        { ...this.fields(dto), ...narrative, version: dto.version + 1 },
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
