ALTER TABLE "houses" ADD COLUMN "userId" integer;--> statement-breakpoint
ALTER TABLE "houses" ADD CONSTRAINT "houses_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id");