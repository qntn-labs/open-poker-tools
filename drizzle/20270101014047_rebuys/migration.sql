CREATE TYPE "purchase_kind" AS ENUM('rebuy', 'addOn');--> statement-breakpoint
CREATE TABLE "chip_purchases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "chip_purchases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tournament_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"kind" "purchase_kind" NOT NULL,
	"cents" integer NOT NULL,
	"chips" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "max_rebuys" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "rebuy_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "rebuy_chips" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "add_on_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "add_on_chips" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "chip_purchases_tournament_idx" ON "chip_purchases" ("tournament_id");--> statement-breakpoint
CREATE INDEX "chip_purchases_entry_idx" ON "chip_purchases" ("entry_id");--> statement-breakpoint
ALTER TABLE "chip_purchases" ADD CONSTRAINT "chip_purchases_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chip_purchases" ADD CONSTRAINT "chip_purchases_entry_id_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "entries"("id") ON DELETE CASCADE;