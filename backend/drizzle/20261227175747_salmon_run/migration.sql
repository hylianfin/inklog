CREATE TABLE "inklog"."salmon_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"client_uuid" uuid,
	"is_private" boolean NOT NULL,
	"is_big_run" boolean NOT NULL,
	"is_eggstra_work" boolean NOT NULL,
	"stage" text,
	"danger_rate" real,
	"clear_waves" smallint,
	"cleared" boolean NOT NULL,
	"king" text,
	"king_defeated" boolean,
	"title_after" text,
	"title_exp_after" smallint,
	"golden_eggs" integer,
	"golden_assist" integer,
	"power_eggs" integer,
	"rescues" integer,
	"rescued" integer,
	"bosses_defeated" integer,
	"team_golden_eggs" integer,
	"team_power_eggs" integer,
	"details" jsonb NOT NULL,
	"note" text,
	"private_note" text,
	"link_url" text,
	"agent" text,
	"agent_version" text,
	"played_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "salmon_shifts_user_id_client_uuid_idx" ON "inklog"."salmon_shifts" ("user_id","client_uuid");--> statement-breakpoint
CREATE INDEX "salmon_shifts_user_id_played_at_idx" ON "inklog"."salmon_shifts" ("user_id","played_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "inklog"."salmon_shifts" ADD CONSTRAINT "salmon_shifts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;