ALTER TABLE "houses" ADD COLUMN "images" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" DROP COLUMN "image";