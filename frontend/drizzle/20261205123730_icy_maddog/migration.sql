ALTER TABLE "houses" ADD COLUMN "district" varchar(80) NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "maid_bedrooms" integer;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "maid_bathrooms" integer;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "floors" real;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "electricity_va" integer;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "price" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "predicted_price" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "market_segment" varchar(30);--> statement-breakpoint
ALTER TABLE "houses" ADD COLUMN "createdAt" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" DROP COLUMN "electricity";--> statement-breakpoint
ALTER TABLE "houses" DROP COLUMN "facilities";--> statement-breakpoint
ALTER TABLE "houses" DROP COLUMN "furnishing";--> statement-breakpoint
ALTER TABLE "houses" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "houses" DROP CONSTRAINT "houses_userId_users_id_fkey", ADD CONSTRAINT "houses_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;