import { Module } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CategoryController } from './category.controller';
import { R2Service } from 'src/common/cloudflare/r2.service';
import { CategoryGateway } from './category.gateway';

@Module({
  controllers: [CategoryController],
  providers: [CategoryService, R2Service, CategoryGateway],
})
export class CategoryModule {}
