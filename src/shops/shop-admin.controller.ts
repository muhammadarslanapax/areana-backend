import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, RequirePerm } from '../common/auth';
import { IdempotencyInterceptor } from '../common/idempotency/idempotency.interceptor';
import { OffsetQueryDto, wrapList } from '../common/pagination';
import { MarkShopPaidDto, ProductCategoryDto, ShopPlanDto } from './dto';
import { ShopsService } from './shops.service';

@ApiTags('admin · shops')
@ApiBearerAuth()
@RequirePerm('*')
@Controller('admin')
export class ShopAdminController {
  constructor(private shops: ShopsService) {}

  @Get('shops/pending')
  async pending() {
    return wrapList(await this.shops.pendingShopOwners());
  }

  @Get('shops')
  list(@Query() query: OffsetQueryDto, @Query('q') q?: string) {
    return this.shops.adminList(query.page, query.limit, q);
  }

  @Get('shops/:id/payments')
  payments(@Param('id') id: string, @Query() query: OffsetQueryDto) {
    return this.shops.payments(id, query.page, query.limit);
  }

  @Post('shops/:id/suspend')
  @UseInterceptors(IdempotencyInterceptor)
  suspend(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.suspend(user.id, id);
  }

  @Post('shops/:id/unsuspend')
  @UseInterceptors(IdempotencyInterceptor)
  unsuspend(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.unsuspend(user.id, id);
  }

  @Post('shops/:id/unpublish')
  @UseInterceptors(IdempotencyInterceptor)
  unpublish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.forceUnpublish(user.id, id);
  }

  @Post('shops/:id/billing/mark-paid')
  @UseInterceptors(IdempotencyInterceptor)
  markPaid(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: MarkShopPaidDto) {
    return this.shops.markPaid(user.id, id, dto);
  }

  @Get('shop-plans')
  async plans() {
    return wrapList(await this.shops.listPlans());
  }

  @Post('shop-plans')
  @UseInterceptors(IdempotencyInterceptor)
  createPlan(@CurrentUser() user: AuthUser, @Body() dto: ShopPlanDto) {
    return this.shops.createPlan(user.id, dto);
  }

  @Patch('shop-plans/:id')
  updatePlan(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ShopPlanDto) {
    return this.shops.updatePlan(user.id, id, dto);
  }

  @Get('product-categories')
  async productCategories() {
    return wrapList(await this.shops.adminProductCategories());
  }

  @Post('product-categories')
  createProductCategory(@CurrentUser() user: AuthUser, @Body() dto: ProductCategoryDto) {
    return this.shops.createProductCategory(user.id, dto);
  }

  @Patch('product-categories/:id')
  updateProductCategory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ProductCategoryDto,
  ) {
    return this.shops.updateProductCategory(user.id, id, dto);
  }

  @Delete('product-categories/:id')
  deleteProductCategory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.deleteProductCategory(user.id, id);
  }
}
