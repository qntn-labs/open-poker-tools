ALTER TABLE "entries" ADD COLUMN "table_number" integer;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "seat_number" integer;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_whole_seat" CHECK (num_nulls("table_number", "seat_number") in (0, 2));