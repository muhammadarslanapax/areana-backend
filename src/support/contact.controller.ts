import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/auth';
import { CreateContactDto } from './dto';
import { SupportTicketsService } from './support.service';

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  constructor(private tickets: SupportTicketsService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post()
  create(@Body() dto: CreateContactDto) {
    return this.tickets.createContact(dto);
  }
}
