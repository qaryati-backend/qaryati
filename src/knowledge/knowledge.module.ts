import { Module } from '@nestjs/common';
import {
  KnowledgeCatalogController,
  KnowledgeController,
} from './knowledge.controller';
import { KnowledgeService } from './knowledge.service';
@Module({
  controllers: [KnowledgeController, KnowledgeCatalogController],
  providers: [KnowledgeService],
})
export class KnowledgeModule {}
