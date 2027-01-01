CREATE TYPE "club_role" AS ENUM('organizer', 'floor', 'member');--> statement-breakpoint
CREATE TYPE "club_visibility" AS ENUM('unlisted', 'private');--> statement-breakpoint
-- A value added to a type cannot be used in the same transaction, so the type is
-- made again.
ALTER TYPE "visibility" RENAME TO "visibility_old";--> statement-breakpoint
CREATE TYPE "visibility" AS ENUM('unlisted', 'members', 'private');--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" SET DATA TYPE "visibility" USING "visibility"::text::"visibility";--> statement-breakpoint
ALTER TABLE "tournaments" ALTER COLUMN "visibility" SET DEFAULT 'unlisted'::"visibility";--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" SET DATA TYPE "visibility" USING "visibility"::text::"visibility";--> statement-breakpoint
ALTER TABLE "series" ALTER COLUMN "visibility" SET DEFAULT 'unlisted'::"visibility";--> statement-breakpoint
DROP TYPE "visibility_old";--> statement-breakpoint
CREATE TABLE "club_guests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"club_id" uuid NOT NULL,
	"name" text NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_guests_key_unique" UNIQUE("club_id","key")
);
--> statement-breakpoint
CREATE TABLE "club_members" (
	"club_id" uuid,
	"user_id" text,
	"role" "club_role" DEFAULT 'member'::"club_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_members_pkey" PRIMARY KEY("club_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "club_requests" (
	"club_id" uuid,
	"user_id" text,
	"blocked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_requests_pkey" PRIMARY KEY("club_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "clubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"visibility" "club_visibility" DEFAULT 'unlisted'::"club_visibility" NOT NULL,
	"approval" boolean DEFAULT true NOT NULL,
	"invite_code" text NOT NULL UNIQUE,
	"discord_webhook_url" text,
	"location_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"club_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournament_declines" (
	"tournament_id" uuid,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournament_declines_pkey" PRIMARY KEY("tournament_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "club_id" uuid;--> statement-breakpoint
ALTER TABLE "structures" ADD COLUMN "club_id" uuid;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "club_id" uuid;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "season_id" uuid;--> statement-breakpoint
CREATE INDEX "club_members_user_idx" ON "club_members" ("user_id");--> statement-breakpoint
CREATE INDEX "club_requests_user_idx" ON "club_requests" ("user_id");--> statement-breakpoint
CREATE INDEX "locations_club_idx" ON "locations" ("club_id");--> statement-breakpoint
CREATE INDEX "seasons_club_idx" ON "seasons" ("club_id");--> statement-breakpoint
CREATE INDEX "structures_club_idx" ON "structures" ("club_id");--> statement-breakpoint
CREATE INDEX "tournament_declines_user_idx" ON "tournament_declines" ("user_id");--> statement-breakpoint
CREATE INDEX "tournaments_club_idx" ON "tournaments" ("club_id");--> statement-breakpoint
CREATE INDEX "tournaments_season_idx" ON "tournaments" ("season_id");--> statement-breakpoint
ALTER TABLE "club_guests" ADD CONSTRAINT "club_guests_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "club_requests" ADD CONSTRAINT "club_requests_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "club_requests" ADD CONSTRAINT "club_requests_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "tournament_declines" ADD CONSTRAINT "tournament_declines_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_declines" ADD CONSTRAINT "tournament_declines_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_season_id_seasons_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE SET NULL;--> statement-breakpoint
-- Every series becomes a club with one season. Both keep the id of the series, so
-- links that people shared still lead somewhere.
INSERT INTO "clubs" ("id", "name", "description", "visibility", "invite_code", "discord_webhook_url", "location_id", "created_at")
SELECT "id", "name", "description", "visibility"::text::"club_visibility", replace(gen_random_uuid()::text, '-', ''), "discord_webhook_url", "location_id", "created_at" FROM "series";--> statement-breakpoint
INSERT INTO "club_members" ("club_id", "user_id", "role", "created_at")
SELECT "series_id", "user_id", CASE "role" WHEN 'organizer' THEN 'organizer' ELSE 'member' END::"club_role", "created_at" FROM "series_members";--> statement-breakpoint
INSERT INTO "seasons" ("id", "club_id", "name", "created_at")
SELECT "id", "id", "name", "created_at" FROM "series";--> statement-breakpoint
UPDATE "tournaments" SET "club_id" = "series_id", "season_id" = "series_id" WHERE "series_id" IS NOT NULL;--> statement-breakpoint
-- The members of a private series saw its private games. They still do.
UPDATE "tournaments" SET "visibility" = 'members' FROM "series"
WHERE "series"."id" = "tournaments"."series_id" AND "series"."visibility" = 'private' AND "tournaments"."visibility" = 'private';
