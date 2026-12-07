import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/auth.metadata';
import { PageDto } from '../population/population.dto';
import { PrismaService } from '../prisma/prisma.service';

@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles('ADMIN')
  async list(@Query() { page, limit }: PageDto) {
    const rows = this.prisma.client.orm.public.AuditLog;
    const total = Number(
      (await rows.aggregate((row) => ({ total: row.count() }))).total,
    );
    const data = await rows
      .select('id', 'actorId', 'action', 'entityType', 'entityId', 'createdAt')
      .orderBy((row) => row.id.desc())
      .offset((page - 1) * limit)
      .limit(limit)
      .all();
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
