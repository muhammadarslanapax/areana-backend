import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/auth';
import { OffsetQueryDto } from '../common/pagination';
import { BlogService } from './blog.service';

@ApiTags('blog')
@Controller()
export class BlogController {
  constructor(private blog: BlogService) {}

  @Public()
  @Get('blog')
  list(@Query() query: OffsetQueryDto) {
    return this.blog.listPublic(query.page, query.limit);
  }

  @Public()
  @Get('blog/:slug')
  detail(@Param('slug') slug: string) {
    return this.blog.publicBySlug(slug);
  }
}
