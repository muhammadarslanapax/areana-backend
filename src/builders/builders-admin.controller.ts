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
import { BuildersService } from './builders.service';
import {
  BuilderListQueryDto,
  CreateBuilderCompanyDto,
  CreateBuilderProjectDto,
  CreateBuilderTypeDto,
  UpdateBuilderCompanyDto,
  UpdateBuilderProjectDto,
  UpdateBuilderTypeDto,
} from './dto';

@ApiBearerAuth()
@ApiTags('admin · builder types')
@RequirePerm('*')
@Controller('admin/builder-types')
export class BuilderTypesAdminController {
  constructor(private builders: BuildersService) {}

  @Get()
  list() {
    return this.builders.listAdminTypes();
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBuilderTypeDto) {
    return this.builders.createType(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateBuilderTypeDto) {
    return this.builders.updateType(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.builders.removeType(user.id, id);
  }
}

@ApiBearerAuth()
@ApiTags('admin · builders')
@RequirePerm('*')
@Controller('admin/builders')
export class BuildersAdminController {
  constructor(private builders: BuildersService) {}

  @Get()
  list(@Query() query: BuilderListQueryDto) {
    return this.builders.listAdmin(query);
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.builders.uploadImage(file);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.builders.adminById(id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBuilderCompanyDto) {
    return this.builders.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateBuilderCompanyDto) {
    return this.builders.update(user.id, id, dto);
  }

  @Post(':id/publish')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.builders.publish(user.id, id);
  }

  @Post(':id/unpublish')
  unpublish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.builders.unpublish(user.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.builders.remove(user.id, id);
  }

  @Get(':id/projects')
  projects(@Param('id') id: string) {
    return this.builders.listProjects(id);
  }

  @Post(':id/projects')
  createProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateBuilderProjectDto,
  ) {
    return this.builders.createProject(user.id, id, dto);
  }

  @Patch(':id/projects/:projectId')
  updateProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateBuilderProjectDto,
  ) {
    return this.builders.updateProject(user.id, id, projectId, dto);
  }

  @Post(':id/projects/:projectId/publish')
  publishProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('projectId') projectId: string,
  ) {
    return this.builders.publishProject(user.id, id, projectId);
  }

  @Post(':id/projects/:projectId/unpublish')
  unpublishProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('projectId') projectId: string,
  ) {
    return this.builders.unpublishProject(user.id, id, projectId);
  }

  @Delete(':id/projects/:projectId')
  removeProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('projectId') projectId: string,
  ) {
    return this.builders.removeProject(user.id, id, projectId);
  }
}
