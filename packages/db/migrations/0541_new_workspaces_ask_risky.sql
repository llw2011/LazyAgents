-- Not an upstream migration: retire and replace it with the next upstream number at a sync (FORK.md).
ALTER TABLE "organization_settings" ALTER COLUMN "approvals_level" SET DEFAULT 'risky';
