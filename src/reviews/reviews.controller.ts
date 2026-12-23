import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public, RequirePerm } from '../common/auth';
import { ReviewsService } from './reviews.service';
import { CursorQueryDto, wrapList } from '../common/pagination';
import { CreateReviewDto } from './dto';

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private reviews: ReviewsService) {}

  @RequirePerm('reviews.write')
  @Post('reviews')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    return this.reviews.create(user.id, dto);
  }

  @RequirePerm('reviews.write')
  @Get('reviews/me')
  async listMine(@CurrentUser() user: AuthUser) {
    return wrapList(await this.reviews.listMine(user.id));
  }

  @Public()
  @Get('venues/:id/reviews')
  listByVenue(@Param('id') id: string, @Query() query: CursorQueryDto) {
    return this.reviews.listByVenue(id, query.cursor, query.limit);
  }

  @Public()
  @Get('courts/:courtId/reviews')
  listByCourt(@Param('courtId') courtId: string, @Query() query: CursorQueryDto) {
    return this.reviews.listByCourt(courtId, query.cursor, query.limit);
  }
}
