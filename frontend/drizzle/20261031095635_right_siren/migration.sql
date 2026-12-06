CREATE TABLE "houses" (
	"id" serial PRIMARY KEY,
	"city" varchar(50) NOT NULL,
	"land_size_m2" real NOT NULL,
	"building_size_m2" real NOT NULL,
	"bedrooms" integer NOT NULL,
	"bathrooms" integer NOT NULL,
	"electricity" varchar(25),
	"facilities" text,
	"certificate" varchar(25),
	"furnishing" varchar(25)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"password" varchar(255) NOT NULL
);
