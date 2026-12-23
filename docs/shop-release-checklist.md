# Shop marketplace release checklist

This branch is `shop_feature`. Do not migrate or deploy production as part of building the branch.

## Before a later release

1. Back up the staging database, then the production database, before any migration.
2. Run `prisma migrate deploy` on staging first. The shop migrations only add a role-scope value, tables, a `shop_owner` role, a default shop plan, and the `shopSubscriptionRequired` setting.
3. Deploy the API from `shop_feature`.
4. Deploy admin and shop-owner web, player web, and mobile together. Old apps keep working because the new tables and routes are additive and venue booking responses are unchanged.
5. Confirm Mailpit is not the production SMTP host.
6. Leave `shopSubscriptionRequired` at `false` unless the business wants new approvals to skip the free period. Changing it does not shorten a free period already granted.

## Rollback

Revert the API and the three clients. The new tables can stay unused. Dropping them is a separate migration, not the rollback.

## Local dry run

Use the local database only (`127.0.0.1`). Mail goes to Mailpit.

1. `npx prisma migrate deploy` and `npx prisma db seed` from `areana-backend`.
2. `npm run test:shop`, `npm run test:auth`, `npm run test:chat`, `npm run test:places`.
3. Flutter: `flutter test test/features/shop/shop_rules_test.dart`.
4. With the API on port 3000 and Mailpit on port 8025: `node scripts/shop-dry-run.mjs`.
5. On the player site, open `/shop` and check loading, empty search, error retry, an out-of-stock item, and a guest sent to sign in. On the admin and shop panels, check the same states in light and dark, and confirm suspend and mark-paid ask before they run.
