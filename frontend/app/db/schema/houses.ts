import {
  serial,
  pgTable,
  varchar,
  integer,
  real,
  bigint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const houses = pgTable("houses", {
  id: serial().primaryKey(),
  title: varchar({length: 120}),
  city: varchar({ length: 50 }).notNull(),
  district: varchar({ length: 80 }).notNull(),
  land_size_m2: real().notNull(),
  building_size_m2: real().notNull(),
  bedrooms: integer().notNull(),
  bathrooms: integer().notNull(),
  maid_bedrooms: integer(),
  maid_bathrooms: integer(),
  floors: real(),
  electricity_va: integer(),
  certificate: varchar({ length: 25 }),

  // Harga final yang dipilih/diinput user & metadata hasil model
  price: bigint({ mode: "number" }).notNull(),
  predicted_price: bigint({ mode: "number" }).notNull(),
  market_segment: varchar({ length: 30 }),

  images: text().array().notNull().default([]),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp().defaultNow().notNull(),
});