CREATE TYPE "cash_move" AS ENUM('buyIn', 'cashOut');--> statement-breakpoint
CREATE TABLE "cash_games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"club_id" uuid NOT NULL,
	"name" text NOT NULL,
	"stakes" text,
	"starts_at" timestamp with time zone NOT NULL,
	"currency" text NOT NULL,
	"buy_in_cents" integer NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cash_moves" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cash_moves_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"player_id" uuid NOT NULL,
	"kind" "cash_move" NOT NULL,
	"cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_moves_not_negative" CHECK ("cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "cash_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"cash_game_id" uuid NOT NULL,
	"user_id" text,
	"guest_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_players_user_unique" UNIQUE("cash_game_id","user_id"),
	CONSTRAINT "cash_players_user_or_guest" CHECK (num_nonnulls("user_id", "guest_name") = 1)
);
--> statement-breakpoint
CREATE INDEX "cash_games_club_idx" ON "cash_games" ("club_id");--> statement-breakpoint
CREATE INDEX "cash_moves_player_idx" ON "cash_moves" ("player_id");--> statement-breakpoint
CREATE INDEX "cash_players_user_idx" ON "cash_players" ("user_id");--> statement-breakpoint
ALTER TABLE "cash_games" ADD CONSTRAINT "cash_games_club_id_clubs_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cash_moves" ADD CONSTRAINT "cash_moves_player_id_cash_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "cash_players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cash_players" ADD CONSTRAINT "cash_players_cash_game_id_cash_games_id_fkey" FOREIGN KEY ("cash_game_id") REFERENCES "cash_games"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cash_players" ADD CONSTRAINT "cash_players_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;