import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const SUPPORT_TICKET_TYPES = ['booking', 'payment', 'venue', 'account', 'other'] as const;
export const SUPPORT_TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
export const CONTACT_SOURCES = ['player_web', 'venue_web'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateSupportTicketDto {
  @ApiProperty({ enum: SUPPORT_TICKET_TYPES })
  @IsIn(SUPPORT_TICKET_TYPES)
  type: string;

  @ApiProperty({ example: 'My booking shows the wrong court.' })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  description: string;
}

export class SetSupportTicketStatusDto {
  @ApiProperty({ enum: SUPPORT_TICKET_STATUSES })
  @IsIn(SUPPORT_TICKET_STATUSES)
  status: string;
}

export class CreateContactDto {
  @ApiProperty({ example: 'Ayesha Khan' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'ayesha@example.com' })
  @Transform(trim)
  @IsEmail()
  @MaxLength(120)
  email: string;

  @ApiProperty({ example: '0301 2345678' })
  @Transform(trim)
  @IsString()
  @Matches(/^[+0-9\s-]{8,20}$/, { message: 'Enter a valid phone number' })
  phone: string;

  @ApiProperty({ example: 'Booking help' })
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  subject: string;

  @ApiProperty({ example: 'I need help changing a court booking for Saturday.' })
  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  message: string;

  @ApiPropertyOptional({ enum: SUPPORT_TICKET_TYPES })
  @IsOptional()
  @IsIn(SUPPORT_TICKET_TYPES)
  type?: string;

  @ApiProperty({ enum: CONTACT_SOURCES })
  @IsIn(CONTACT_SOURCES)
  source: string;

  /** Honeypot. Real browsers leave this empty. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  website?: string;
}
