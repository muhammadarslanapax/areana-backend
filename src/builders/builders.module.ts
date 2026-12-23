import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { BuilderTypesAdminController, BuildersAdminController } from './builders-admin.controller';
import { BuildersController } from './builders.controller';
import { BuildersService } from './builders.service';

@Module({
  imports: [StorageModule],
  controllers: [BuildersController, BuilderTypesAdminController, BuildersAdminController],
  providers: [BuildersService],
})
export class BuildersModule {}
