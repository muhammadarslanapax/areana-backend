-- Guest contact-form tickets: optional user, plus the submitted contact fields.

ALTER TABLE "SupportTicket" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "SupportTicket" DROP CONSTRAINT "SupportTicket_userId_fkey";
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "SupportTicket" ADD COLUMN "contactName" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN "contactEmail" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN "contactPhone" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN "subject" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN "source" TEXT;

CREATE INDEX "SupportTicket_contactEmail_idx" ON "SupportTicket"("contactEmail");
