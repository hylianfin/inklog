ALTER TABLE "inklog"."battles" ADD COLUMN "game" text DEFAULT 'splatoon-3' NOT NULL;--> statement-breakpoint
ALTER TABLE "inklog"."imports" ADD COLUMN "game" text;