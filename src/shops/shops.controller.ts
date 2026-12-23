import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Public } from '../common/auth';
import { IdempotencyInterceptor } from '../common/idempotency/idempotency.interceptor';
import { OffsetQueryDto } from '../common/pagination';
import { CartItemDto, CheckoutDto, ProductListQueryDto, ShopListQueryDto } from './dto';
import { ShopsService } from './shops.service';

@ApiTags('shops')
@Controller()
export class ShopsController {
  constructor(private shops: ShopsService) {}

  @Public()
  @Get('shops')
  list(@Query() query: ShopListQueryDto) {
    return this.shops.listPublic(query);
  }

  @Public()
  @Get('shops/:id/products')
  products(
    @Param('id') id: string,
    @Query() query: OffsetQueryDto,
    @Query('category') category?: string,
  ) {
    return this.shops.publicProducts(id, query.page, query.limit, category);
  }

  @Public()
  @Get('shops/:id')
  detail(@Param('id') id: string) {
    return this.shops.publicDetail(id);
  }

  @Public()
  @Get('product-categories')
  catalogCategories() {
    return this.shops.listCatalogCategories();
  }

  @Public()
  @Get('products')
  catalog(@Query() query: ProductListQueryDto) {
    return this.shops.listPublicProducts(query);
  }

  @Public()
  @Get('products/:id')
  product(@Param('id') id: string) {
    return this.shops.publicProduct(id);
  }

  @ApiBearerAuth()
  @Get('cart')
  cart(@CurrentUser() user: AuthUser) {
    return this.shops.cart(user);
  }

  @ApiBearerAuth()
  @Post('cart/items')
  addItem(@CurrentUser() user: AuthUser, @Body() dto: CartItemDto) {
    return this.shops.addCartItem(user, dto);
  }

  @ApiBearerAuth()
  @Patch('cart/items')
  setItem(@CurrentUser() user: AuthUser, @Body() dto: CartItemDto) {
    return this.shops.addCartItem(user, dto);
  }

  @ApiBearerAuth()
  @Delete('cart/items/:productId')
  removeItem(@CurrentUser() user: AuthUser, @Param('productId') productId: string) {
    return this.shops.removeCartItem(user, productId);
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(IdempotencyInterceptor)
  @Post('orders')
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.shops.checkout(user, dto);
  }

  @ApiBearerAuth()
  @Get('orders/me')
  mine(@CurrentUser() user: AuthUser, @Query() query: OffsetQueryDto) {
    return this.shops.myOrders(user, query.page, query.limit);
  }

  @ApiBearerAuth()
  @Get('orders/:id')
  one(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.myOrder(user, id);
  }

  @ApiBearerAuth()
  @Post('orders/:id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.shops.cancelMine(user, id);
  }
}
