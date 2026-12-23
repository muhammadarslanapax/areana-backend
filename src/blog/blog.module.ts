import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { BlogAdminController } from './blog-admin.controller';
import { BlogController } from './blog.controller';
import { BlogService } from './blog.service';

@Module({
  imports: [StorageModule],
  controllers: [BlogController, BlogAdminController],
  providers: [BlogService],
})
export class BlogModule {}
