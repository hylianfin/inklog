CREATE SCHEMA "inklog";
--> statement-breakpoint
CREATE TABLE "inklog"."api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"hash" text NOT NULL UNIQUE,
	"hint" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "inklog"."battle_players" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inklog"."battle_players_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"battle_id" uuid NOT NULL,
	"team" text NOT NULL,
	"is_me" boolean DEFAULT false NOT NULL,
	"rank_in_team" smallint,
	"name" text,
	"number" text,
	"splashtag_title" text,
	"weapon" text,
	"kill" smallint,
	"assist" smallint,
	"kill_or_assist" smallint,
	"death" smallint,
	"special" smallint,
	"signal" smallint,
	"inked" integer,
	"disconnected" boolean DEFAULT false NOT NULL,
	"crown" text,
	"species" text,
	"gears" jsonb
);
--> statement-breakpoint
CREATE TABLE "inklog"."battles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"client_uuid" uuid,
	"source" text NOT NULL,
	"lobby" text,
	"rule" text,
	"stage" text,
	"weapon" text,
	"result" text,
	"knockout" boolean,
	"rank_in_team" smallint,
	"kill" smallint,
	"assist" smallint,
	"kill_or_assist" smallint,
	"death" smallint,
	"special" smallint,
	"signal" smallint,
	"inked" integer,
	"medals" text[],
	"rank_after" text,
	"x_power_before" real,
	"x_power_after" real,
	"details" jsonb DEFAULT '{}' NOT NULL,
	"note" text,
	"private_note" text,
	"link_url" text,
	"agent" text,
	"agent_version" text,
	"mood" smallint,
	"tags" text[],
	"replay_code" text,
	"party_size" smallint,
	"played_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inklog"."follows" (
	"follower_id" uuid,
	"followee_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follows_pkey" PRIMARY KEY("follower_id","followee_id")
);
--> statement-breakpoint
CREATE TABLE "inklog"."identities" (
	"provider" text,
	"subject" text,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identities_pkey" PRIMARY KEY("provider","subject")
);
--> statement-breakpoint
CREATE TABLE "inklog"."imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"source" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"imported" integer DEFAULT 0 NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"invalid" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inklog"."oidc_logins" (
	"state" text PRIMARY KEY,
	"provider" text NOT NULL,
	"code_verifier" text NOT NULL,
	"nonce" text,
	"redirect_to" text,
	"link_user_id" text,
	"link_session_id" text,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inklog"."sessions" (
	"id" text PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_active_at" timestamp with time zone NOT NULL,
	"mfa" text,
	"metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "inklog"."team_members" (
	"team_id" uuid,
	"user_id" uuid,
	"role" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_members_pkey" PRIMARY KEY("team_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "inklog"."teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"invite_code" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inklog"."users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"handle" text NOT NULL UNIQUE,
	"display_name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"password_hash" text,
	"avatar_url" text,
	"bio" text,
	"is_public" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "api_keys_user_id_idx" ON "inklog"."api_keys" ("user_id");--> statement-breakpoint
CREATE INDEX "battle_players_battle_id_idx" ON "inklog"."battle_players" ("battle_id");--> statement-breakpoint
CREATE UNIQUE INDEX "battles_user_id_client_uuid_idx" ON "inklog"."battles" ("user_id","client_uuid");--> statement-breakpoint
CREATE INDEX "battles_user_id_played_at_idx" ON "inklog"."battles" ("user_id","played_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "battles_played_at_idx" ON "inklog"."battles" ("played_at");--> statement-breakpoint
CREATE INDEX "follows_followee_id_idx" ON "inklog"."follows" ("followee_id");--> statement-breakpoint
CREATE INDEX "identities_user_id_idx" ON "inklog"."identities" ("user_id");--> statement-breakpoint
CREATE INDEX "imports_user_id_idx" ON "inklog"."imports" ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "imports_one_active_per_user_idx" ON "inklog"."imports" ("user_id") WHERE "status" in ('queued', 'running');--> statement-breakpoint
CREATE INDEX "oidc_logins_expires_at_idx" ON "inklog"."oidc_logins" ("expires_at");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "inklog"."sessions" ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "inklog"."sessions" ("expires_at");--> statement-breakpoint
CREATE INDEX "team_members_user_id_idx" ON "inklog"."team_members" ("user_id");--> statement-breakpoint
ALTER TABLE "inklog"."api_keys" ADD CONSTRAINT "api_keys_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."battle_players" ADD CONSTRAINT "battle_players_battle_id_battles_id_fkey" FOREIGN KEY ("battle_id") REFERENCES "inklog"."battles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."battles" ADD CONSTRAINT "battles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."follows" ADD CONSTRAINT "follows_follower_id_users_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."follows" ADD CONSTRAINT "follows_followee_id_users_id_fkey" FOREIGN KEY ("followee_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."identities" ADD CONSTRAINT "identities_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."imports" ADD CONSTRAINT "imports_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."team_members" ADD CONSTRAINT "team_members_team_id_teams_id_fkey" FOREIGN KEY ("team_id") REFERENCES "inklog"."teams"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."team_members" ADD CONSTRAINT "team_members_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;