import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, RequirePerm } from '../common/auth';
import { BlogService } from './blog.service';
import { BlogListQueryDto, CreateBlogPostDto, UpdateBlogPostDto } from './dto';

@ApiBearerAuth()
@ApiTags('admin · blog')
@RequirePerm('*')
@Controller('admin/blog')
export class BlogAdminController {
  constructor(private blog: BlogService) {}

  @Get()
  list(@Query() query: BlogListQueryDto) {
    return this.blog.listAdmin(query);
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.blog.uploadImage(file);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.blog.adminById(id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBlogPostDto) {
    return this.blog.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateBlogPostDto) {
    return this.blog.update(user.id, id, dto);
  }

  @Post(':id/publish')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.blog.publish(user.id, id);
  }

  @Post(':id/unpublish')
  unpublish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.blog.unpublish(user.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.blog.remove(user.id, id);
  }
}
