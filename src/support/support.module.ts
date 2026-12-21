import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { ContactController } from './contact.controller';
import { SupportTicketsController } from './support.controller';
import { SupportTicketsService } from './support.service';

@Module({
  imports: [StorageModule, AuthModule],
  controllers: [SupportTicketsController, ContactController],
  providers: [SupportTicketsService],
  exports: [SupportTicketsService],
})
export class SupportModule {}
