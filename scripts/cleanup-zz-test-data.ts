/**
 * One-time hard delete of the named ZZ QA records:
 *   ZZ TEST Arena, ZZ Test Staff, ZZ Test Owner, plus their chat threads.
 *
 * Run from areana-backend:
 *   npx ts-node scripts/cleanup-zz-test-data.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const VENUE_NAME = 'ZZ TEST Arena';
const OWNER_NAME = 'ZZ Test Owner';
const STAFF_NAME = 'ZZ Test Staff';

async function main() {
  const venues = await prisma.venue.findMany({
    where: { name: { equals: VENUE_NAME, mode: 'insensitive' } },
    select: { id: true, name: true, ownerId: true },
  });
  const owners = await prisma.user.findMany({
    where: { name: { equals: OWNER_NAME, mode: 'insensitive' } },
    select: { id: true, email: true, name: true },
  });
  const staff = await prisma.user.findMany({
    where: { name: { equals: STAFF_NAME, mode: 'insensitive' } },
    select: { id: true, email: true, name: true },
  });

  console.log(
    JSON.stringify(
      {
        venues: venues.map((v) => v.id),
        owners: owners.map((u) => u.email),
        staff: staff.map((u) => u.email),
      },
      null,
      2,
    ),
  );

  const venueIds = venues.map((v) => v.id);
  const userIds = [...owners, ...staff].map((u) => u.id);

  await prisma.$transaction(async (tx) => {
    if (venueIds.length > 0 || userIds.length > 0) {
      const conversations = await tx.conversation.findMany({
        where: {
          OR: [
            ...(venueIds.length ? [{ venueId: { in: venueIds } }] : []),
            ...(userIds.length ? [{ playerId: { in: userIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const conversationIds = conversations.map((c) => c.id);
      if (conversationIds.length > 0) {
        await tx.chatMessage.deleteMany({ where: { conversationId: { in: conversationIds } } });
        await tx.conversation.deleteMany({ where: { id: { in: conversationIds } } });
      }
      if (userIds.length > 0) {
        await tx.chatMessage.deleteMany({ where: { senderId: { in: userIds } } });
      }
    }

    if (venueIds.length > 0) {
      const bookings = await tx.booking.findMany({
        where: { venueId: { in: venueIds } },
        select: { id: true },
      });
      const bookingIds = bookings.map((b) => b.id);
      if (bookingIds.length > 0) {
        await tx.review.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.dispute.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.promoRedemption.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.booking.deleteMany({ where: { id: { in: bookingIds } } });
      }
      await tx.review.deleteMany({ where: { venueId: { in: venueIds } } });
      await tx.gamePost.deleteMany({ where: { venueId: { in: venueIds } } });
      await tx.venue.deleteMany({ where: { id: { in: venueIds } } });
    }

    for (const id of userIds) {
      await tx.auditLog.updateMany({ where: { actorId: id }, data: { actorId: null } });
      await tx.venueBadge.updateMany({ where: { grantedById: id }, data: { grantedById: null } });
      await tx.dispute.deleteMany({ where: { raisedById: id } });
      await tx.dispute.updateMany({ where: { resolvedById: id }, data: { resolvedById: null } });
      await tx.venueReport.deleteMany({ where: { userId: id } });
      await tx.venueReport.updateMany({ where: { resolvedById: id }, data: { resolvedById: null } });
      await tx.referral.deleteMany({ where: { OR: [{ referrerId: id }, { refereeId: id }] } });
      const posts = await tx.gamePost.findMany({ where: { creatorId: id }, select: { id: true } });
      if (posts.length > 0) {
        await tx.gameParticipant.deleteMany({ where: { postId: { in: posts.map((p) => p.id) } } });
        await tx.gamePost.deleteMany({ where: { creatorId: id } });
      }
      await tx.gameParticipant.updateMany({ where: { userId: id }, data: { userId: null } });
      await tx.gamePost.updateMany({ where: { curatedById: id }, data: { curatedById: null } });
      const leftover = await tx.booking.findMany({ where: { userId: id }, select: { id: true } });
      if (leftover.length > 0) {
        const ids = leftover.map((b) => b.id);
        await tx.review.deleteMany({ where: { bookingId: { in: ids } } });
        await tx.dispute.deleteMany({ where: { bookingId: { in: ids } } });
        await tx.booking.deleteMany({ where: { id: { in: ids } } });
      }
      await tx.review.deleteMany({ where: { userId: id } });
      await tx.promoRedemption.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    }
  });

  const remaining = {
    venues: await prisma.venue.count({
      where: { name: { equals: VENUE_NAME, mode: 'insensitive' } },
    }),
    owners: await prisma.user.count({
      where: { name: { equals: OWNER_NAME, mode: 'insensitive' } },
    }),
    staff: await prisma.user.count({
      where: { name: { equals: STAFF_NAME, mode: 'insensitive' } },
    }),
  };
  console.log(JSON.stringify({ remaining }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
