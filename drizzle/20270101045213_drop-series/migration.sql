ALTER TABLE "series_members" DROP CONSTRAINT "series_members_series_id_series_id_fkey";--> statement-breakpoint
ALTER TABLE "tournaments" DROP CONSTRAINT "tournaments_series_id_series_id_fkey";--> statement-breakpoint
DROP TABLE "series";--> statement-breakpoint
DROP TABLE "series_members";--> statement-breakpoint
DROP INDEX "tournaments_series_idx";--> statement-breakpoint
ALTER TABLE "tournaments" DROP COLUMN "series_id";--> statement-breakpoint
DROP TYPE "member_role";