ALTER TABLE "inklog"."users" ADD COLUMN "role" text DEFAULT 'player' NOT NULL;--> statement-breakpoint
ALTER TABLE "inklog"."users" ADD COLUMN "suspended_at" timestamp with time zone;