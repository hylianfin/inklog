CREATE TABLE "inklog"."audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inklog"."audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"network" text,
	"user_agent" text,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "inklog"."refresh_tokens" (
	"id" text PRIMARY KEY,
	"family_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"claims" jsonb
);
--> statement-breakpoint
CREATE TABLE "inklog"."token_families" (
	"id" text PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_log_user_id_at_idx" ON "inklog"."audit_log" ("user_id","at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_log_at_idx" ON "inklog"."audit_log" ("at");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_id_idx" ON "inklog"."refresh_tokens" ("family_id");--> statement-breakpoint
CREATE INDEX "token_families_user_id_idx" ON "inklog"."token_families" ("user_id");--> statement-breakpoint
CREATE INDEX "token_families_expires_at_idx" ON "inklog"."token_families" ("expires_at");--> statement-breakpoint
ALTER TABLE "inklog"."audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_family_id_token_families_id_fkey" FOREIGN KEY ("family_id") REFERENCES "inklog"."token_families"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inklog"."token_families" ADD CONSTRAINT "token_families_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "inklog"."users"("id") ON DELETE CASCADE;