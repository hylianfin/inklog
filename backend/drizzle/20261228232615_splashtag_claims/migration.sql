ALTER TABLE "inklog"."users" ADD COLUMN "splashtag_name" text;--> statement-breakpoint
ALTER TABLE "inklog"."users" ADD COLUMN "splashtag_number" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_splashtag_idx" ON "inklog"."users" ("splashtag_name","splashtag_number");