-- Keys used to be random, and a player could have several. Those can't be shown
-- again, so everyone starts with a new one.
DELETE FROM "inklog"."api_keys";--> statement-breakpoint
ALTER TABLE "inklog"."api_keys" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "inklog"."api_keys" DROP COLUMN "hint";--> statement-breakpoint
DROP INDEX "inklog"."api_keys_user_id_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "api_keys_user_id_idx" ON "inklog"."api_keys" ("user_id");