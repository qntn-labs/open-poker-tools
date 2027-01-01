DROP INDEX "tournaments_public_idx";--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" SET DATA TYPE text;--> statement-breakpoint
-- What was listed for everyone is now for anyone with the link.
UPDATE "series" SET "visibility" = 'unlisted' WHERE "visibility" = 'public';--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" SET DATA TYPE text;--> statement-breakpoint
UPDATE "tournaments" SET "visibility" = 'unlisted' WHERE "visibility" = 'public';--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "visibility";--> statement-breakpoint
CREATE TYPE "visibility" AS ENUM('unlisted', 'private');--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" SET DATA TYPE "visibility" USING "visibility"::"visibility";--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" SET DEFAULT 'unlisted'::"visibility";--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" SET DATA TYPE "visibility" USING "visibility"::"visibility";--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" SET DEFAULT 'unlisted'::"visibility";