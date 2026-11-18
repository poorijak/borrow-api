import { Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { GenerativeService } from './generative.service';
import { EmbedService } from './embed.service';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [SearchController],
  providers: [SearchService, GenerativeService, EmbedService],
  exports: [SearchService],
})
export class SearchModule {}
