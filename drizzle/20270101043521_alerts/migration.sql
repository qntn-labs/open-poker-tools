CREATE TYPE "alert" AS ENUM('newGames', 'reminders', 'signUps', 'changeEmails');--> statement-breakpoint
ALTER TYPE "tournament_status" ADD VALUE 'canceled';--> statement-breakpoint
CREATE TABLE "muted_alerts" (
	"user_id" text,
	"alert" "alert",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "muted_alerts_pkey" PRIMARY KEY("user_id","alert")
);
--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "time_zone" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "sign_up_opens_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "sign_up_announced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "day_reminder_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "hour_reminder_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "muted_alerts" ADD CONSTRAINT "muted_alerts_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;