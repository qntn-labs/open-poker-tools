CREATE TYPE "email_delivery_status" AS ENUM('pending', 'sent', 'delivered', 'failed', 'bounced', 'complained', 'suppressed', 'blocked_dev', 'suppressed_blocked');--> statement-breakpoint
CREATE TYPE "email_provider" AS ENUM('resend');--> statement-breakpoint
CREATE TYPE "email_suppression_reason" AS ENUM('bounced', 'complained', 'suppressed');--> statement-breakpoint
CREATE TYPE "bounty_type" AS ENUM('none', 'fixed', 'progressive');--> statement-breakpoint
CREATE TYPE "member_role" AS ENUM('organizer', 'player');--> statement-breakpoint
CREATE TYPE "player_status" AS ENUM('registered', 'waitlisted');--> statement-breakpoint
CREATE TYPE "tournament_status" AS ENUM('scheduled', 'running', 'finished');--> statement-breakpoint
CREATE TYPE "visibility" AS ENUM('public', 'unlisted', 'private');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY,
	"key" text NOT NULL UNIQUE,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"username" text NOT NULL UNIQUE,
	"display_username" text
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider" "email_provider" DEFAULT 'resend'::"email_provider" NOT NULL,
	"provider_message_id" text,
	"from_mailbox" varchar(500) NOT NULL,
	"reply_to_mailbox" varchar(500),
	"to_recipients" jsonb NOT NULL,
	"blocked_recipients" jsonb NOT NULL,
	"subject" varchar(500) NOT NULL,
	"status" "email_delivery_status" DEFAULT 'pending'::"email_delivery_status" NOT NULL,
	"error_message" text,
	"metadata" jsonb,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"terminal_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_delivery_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"delivery_id" uuid,
	"provider" "email_provider",
	"provider_message_id" text,
	"webhook_id" varchar(255) UNIQUE,
	"event_type" varchar(100) NOT NULL,
	"payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_suppressions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" varchar(320) NOT NULL UNIQUE,
	"reason" "email_suppression_reason" NOT NULL,
	"source_delivery_id" uuid,
	"source_provider_message_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eliminations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "eliminations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tournament_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL UNIQUE,
	"by_player_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tournament_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entries_player_number_unique" UNIQUE("player_id","number")
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"city" text,
	"postcode" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "results" (
	"player_id" uuid PRIMARY KEY,
	"tournament_id" uuid NOT NULL,
	"place" integer NOT NULL,
	"entries" integer NOT NULL,
	"knockouts" integer NOT NULL,
	"prize_cents" integer NOT NULL,
	"bounty_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "series" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"visibility" "visibility" DEFAULT 'unlisted'::"visibility" NOT NULL,
	"location_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "series_members" (
	"series_id" uuid,
	"user_id" text,
	"role" "member_role" DEFAULT 'player'::"member_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "series_members_pkey" PRIMARY KEY("series_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "structures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"levels" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournament_invitations" (
	"tournament_id" uuid,
	"user_id" text,
	"invited_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournament_invitations_pkey" PRIMARY KEY("tournament_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "tournament_organizers" (
	"tournament_id" uuid,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournament_organizers_pkey" PRIMARY KEY("tournament_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "tournament_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tournament_id" uuid NOT NULL,
	"user_id" text,
	"guest_name" text,
	"status" "player_status" DEFAULT 'registered'::"player_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournament_players_user_unique" UNIQUE("tournament_id","user_id"),
	CONSTRAINT "tournament_players_user_or_guest" CHECK (num_nonnulls("user_id", "guest_name") = 1)
);
--> statement-breakpoint
CREATE TABLE "tournaments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"visibility" "visibility" DEFAULT 'unlisted'::"visibility" NOT NULL,
	"status" "tournament_status" DEFAULT 'scheduled'::"tournament_status" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"series_id" uuid,
	"location_id" uuid,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"buy_in_cents" integer DEFAULT 0 NOT NULL,
	"bounty_type" "bounty_type" DEFAULT 'none'::"bounty_type" NOT NULL,
	"bounty_cents" integer DEFAULT 0 NOT NULL,
	"starting_stack" integer NOT NULL,
	"levels" jsonb NOT NULL,
	"late_reg_levels" integer DEFAULT 0 NOT NULL,
	"max_reentries" integer DEFAULT 0 NOT NULL,
	"max_players" integer,
	"seats_per_table" integer DEFAULT 9 NOT NULL,
	"payout_shares" jsonb,
	"clock_level" integer DEFAULT 0 NOT NULL,
	"clock_elapsed_ms" integer DEFAULT 0 NOT NULL,
	"clock_running_since" timestamp with time zone,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"display_code" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournaments_bounty_within_buy_in" CHECK ("bounty_cents" between 0 and "buy_in_cents")
);
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
CREATE INDEX "email_deliveries_status_idx" ON "email_deliveries" ("status","created_at");--> statement-breakpoint
CREATE INDEX "email_deliveries_provider_message_idx" ON "email_deliveries" ("provider_message_id");--> statement-breakpoint
CREATE INDEX "email_delivery_events_delivery_idx" ON "email_delivery_events" ("delivery_id","created_at");--> statement-breakpoint
CREATE INDEX "email_delivery_events_provider_message_idx" ON "email_delivery_events" ("provider_message_id");--> statement-breakpoint
CREATE INDEX "email_delivery_events_webhook_idx" ON "email_delivery_events" ("webhook_id");--> statement-breakpoint
CREATE INDEX "email_suppressions_reason_idx" ON "email_suppressions" ("reason","created_at");--> statement-breakpoint
CREATE INDEX "eliminations_tournament_idx" ON "eliminations" ("tournament_id");--> statement-breakpoint
CREATE INDEX "entries_tournament_idx" ON "entries" ("tournament_id");--> statement-breakpoint
CREATE INDEX "locations_owner_idx" ON "locations" ("owner_id");--> statement-breakpoint
CREATE INDEX "results_tournament_idx" ON "results" ("tournament_id");--> statement-breakpoint
CREATE INDEX "series_members_user_idx" ON "series_members" ("user_id");--> statement-breakpoint
CREATE INDEX "structures_owner_idx" ON "structures" ("owner_id");--> statement-breakpoint
CREATE INDEX "tournament_invitations_user_idx" ON "tournament_invitations" ("user_id");--> statement-breakpoint
CREATE INDEX "tournament_organizers_user_idx" ON "tournament_organizers" ("user_id");--> statement-breakpoint
CREATE INDEX "tournament_players_user_idx" ON "tournament_players" ("user_id");--> statement-breakpoint
CREATE INDEX "tournaments_public_idx" ON "tournaments" ("visibility","starts_at");--> statement-breakpoint
CREATE INDEX "tournaments_series_idx" ON "tournaments" ("series_id");--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "email_delivery_events" ADD CONSTRAINT "email_delivery_events_delivery_id_email_deliveries_id_fkey" FOREIGN KEY ("delivery_id") REFERENCES "email_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_source_delivery_id_email_deliveries_id_fkey" FOREIGN KEY ("source_delivery_id") REFERENCES "email_deliveries"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "eliminations" ADD CONSTRAINT "eliminations_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "eliminations" ADD CONSTRAINT "eliminations_entry_id_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "entries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "eliminations" ADD CONSTRAINT "eliminations_by_player_id_tournament_players_id_fkey" FOREIGN KEY ("by_player_id") REFERENCES "tournament_players"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_player_id_tournament_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "tournament_players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_owner_id_user_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "results" ADD CONSTRAINT "results_player_id_tournament_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "tournament_players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "results" ADD CONSTRAINT "results_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "series" ADD CONSTRAINT "series_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "series_members" ADD CONSTRAINT "series_members_series_id_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "series_members" ADD CONSTRAINT "series_members_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_owner_id_user_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_invitations" ADD CONSTRAINT "tournament_invitations_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_invitations" ADD CONSTRAINT "tournament_invitations_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_invitations" ADD CONSTRAINT "tournament_invitations_invited_by_id_user_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "tournament_organizers" ADD CONSTRAINT "tournament_organizers_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_organizers" ADD CONSTRAINT "tournament_organizers_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_players" ADD CONSTRAINT "tournament_players_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournament_players" ADD CONSTRAINT "tournament_players_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_series_id_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL;