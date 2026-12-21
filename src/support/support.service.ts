import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma';
import { MailService } from '../auth/mail.service';
import { StorageService } from '../storage/storage.service';
import { contactAdminEmail, contactReceiptEmail, contactStatusEmail } from './contact-email';
import { CreateContactDto, SUPPORT_TICKET_STATUSES } from './dto';

const playerSelect = {
  id: true,
  type: true,
  description: true,
  attachmentUrl: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

const SUPPORT_INBOX = (process.env.SUPPORT_INBOX ?? 'info@sportivo.pk').trim().toLowerCase();

@Injectable()
export class SupportTicketsService {
  private readonly logger = new Logger(SupportTicketsService.name);

  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
    private mail: MailService,
  ) {}

  listMine(userId: string) {
    return this.prisma.supportTicket.findMany({
      where: { userId },
      select: playerSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    userId: string,
    input: { type: string; description: string },
    file?: Express.Multer.File,
  ) {
    const description = input.description.trim();
    if (description.length < 10) {
      throw new BadRequestException('Describe the issue in at least 10 characters');
    }
    const attachmentUrl = file ? (await this.storage.saveSupportImage(file)).url : null;
    return this.prisma.supportTicket.create({
      data: {
        userId,
        type: input.type,
        description,
        attachmentUrl,
        source: 'player_app',
      },
      select: playerSelect,
    });
  }

  async createContact(dto: CreateContactDto) {
    if (dto.website?.trim()) {
      return { received: true };
    }

    const email = dto.email.toLowerCase();
    const ticket = await this.prisma.supportTicket.create({
      data: {
        type: dto.type ?? 'other',
        description: dto.message,
        contactName: dto.name,
        contactEmail: email,
        contactPhone: dto.phone,
        subject: dto.subject,
        source: dto.source,
      },
    });

    void this.sendContactCreatedMail(ticket);
    return { id: ticket.id, status: ticket.status, received: true };
  }

  /** Admin inbox. Permissions are checked on the admin controller. */
  list(status?: string) {
    if (status && !SUPPORT_TICKET_STATUSES.includes(status as (typeof SUPPORT_TICKET_STATUSES)[number])) {
      throw new BadRequestException('Unknown ticket status');
    }
    return this.prisma.supportTicket.findMany({
      where: status ? { status } : {},
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async setStatus(actorId: string, id: string, status: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    if (ticket.status === status) {
      return ticket;
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id },
      data: { status },
      include: { user: { select: { name: true, email: true } } },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'support_ticket.status',
        entity: 'support_ticket',
        entityId: id,
        details: status,
      },
    });
    void this.sendStatusMail(updated);
    return updated;
  }

  private recipientOf(ticket: {
    contactEmail: string | null;
    contactName: string | null;
    user: { name: string | null; email: string } | null;
  }): { email: string; name: string } | null {
    const email = (ticket.contactEmail || ticket.user?.email || '').trim().toLowerCase();
    if (!email) return null;
    return {
      email,
      name: ticket.contactName || ticket.user?.name || 'there',
    };
  }

  private async sendMailSafe(to: string, subject: string, text: string, html: string, context: string) {
    try {
      await this.mail.sendMail(to, subject, text, html);
    } catch (e) {
      this.logger.error(`Support email failed (${context} → ${to}): ${(e as Error).message}`);
    }
  }

  private async sendContactCreatedMail(ticket: {
    id: string;
    contactName: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    subject: string | null;
    description: string;
    source: string | null;
  }) {
    const name = ticket.contactName ?? 'Guest';
    const email = ticket.contactEmail ?? '';
    const subject = ticket.subject ?? 'Contact request';
    const admin = contactAdminEmail({
      id: ticket.id,
      name,
      email,
      phone: ticket.contactPhone ?? '',
      subject,
      message: ticket.description,
      source: ticket.source ?? 'player_web',
    });
    const receipt = contactReceiptEmail({ id: ticket.id, name, subject });
    const inbox = [...new Set([SUPPORT_INBOX, (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase()].filter(Boolean))];

    await Promise.all([
      ...inbox.map((to) => this.sendMailSafe(to, admin.subject, admin.text, admin.html, `contact-admin ${ticket.id}`)),
      email
        ? this.sendMailSafe(email, receipt.subject, receipt.text, receipt.html, `contact-receipt ${ticket.id}`)
        : Promise.resolve(),
    ]);
  }

  private async sendStatusMail(ticket: {
    id: string;
    status: string;
    subject: string | null;
    type: string;
    contactEmail: string | null;
    contactName: string | null;
    user: { name: string | null; email: string } | null;
  }) {
    const recipient = this.recipientOf(ticket);
    if (!recipient) return;
    const mail = contactStatusEmail({
      id: ticket.id,
      name: recipient.name,
      subject: ticket.subject || ticket.type,
      status: ticket.status,
    });
    await this.sendMailSafe(recipient.email, mail.subject, mail.text, mail.html, `contact-status ${ticket.id}`);
  }
}
