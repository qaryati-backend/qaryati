import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { GovernoratesModule } from './governorates/governorates.module';
import { VillagesModule } from './villages/villages.module';
import { PopulationModule } from './population/population.module';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { AuditController } from './audit/audit.controller';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    GovernoratesModule,
    VillagesModule,
    PopulationModule,
    KnowledgeModule,
  ],
  controllers: [AppController, AuditController],
  providers: [AppService],
})
export class AppModule {}
