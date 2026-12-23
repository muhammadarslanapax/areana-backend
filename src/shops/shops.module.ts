import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { ShopAdminController } from './shop-admin.controller';
import { ShopOwnerController } from './shop-owner.controller';
import { ShopsController } from './shops.controller';
import { ShopsService } from './shops.service';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [ShopsController, ShopOwnerController, ShopAdminController],
  providers: [ShopsService],
  exports: [ShopsService],
})
export class ShopsModule {}
