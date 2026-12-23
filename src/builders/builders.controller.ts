import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/auth';
import { BuildersService } from './builders.service';
import { BuilderListQueryDto } from './dto';

@ApiTags('builders')
@Controller()
export class BuildersController {
  constructor(private builders: BuildersService) {}

  @Public()
  @Get('builders/types')
  types() {
    return this.builders.listPublicTypes();
  }

  @Public()
  @Get('builders')
  list(@Query() query: BuilderListQueryDto) {
    return this.builders.listPublic(query);
  }

  @Public()
  @Get('builders/:slug')
  detail(@Param('slug') slug: string) {
    return this.builders.publicBySlug(slug);
  }
}
