CREATE TABLE "deal_shares" (
	"player_id" uuid PRIMARY KEY,
	"tournament_id" uuid NOT NULL,
	"chips" integer,
	"prize_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "deal_shares_tournament_idx" ON "deal_shares" ("tournament_id");--> statement-breakpoint
ALTER TABLE "deal_shares" ADD CONSTRAINT "deal_shares_player_id_tournament_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "tournament_players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "deal_shares" ADD CONSTRAINT "deal_shares_tournament_id_tournaments_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE;