CREATE TABLE "inklog"."hidden_players" (
	"name" text,
	"number" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hidden_players_pkey" PRIMARY KEY("name","number")
);
--> statement-breakpoint
CREATE TABLE "inklog"."reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"reason" text NOT NULL,
	"page" text NOT NULL,
	"message" text NOT NULL,
	"name" text,
	"email" text,
	"user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"outcome" text
);
--> statement-breakpoint
CREATE TABLE "inklog"."site_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1,
	"notice" text,
	"sign_ups_paused" boolean DEFAULT false NOT NULL,
	"uploads_paused" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX "reports_created_at_idx" ON "inklog"."reports" ("created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "inklog"."reports" ADD CONSTRAINT "reports_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE SET NULL;