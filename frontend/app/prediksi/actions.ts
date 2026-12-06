"use server";

import { and, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { db } from "@/app/db";
import { houses } from "@/app/db/schema/houses";
import { users } from "@/app/db/schema/users";

export type RecommendedHouse = {
  id: number;
  city: string;
  district: string;
  land_size_m2: number;
  building_size_m2: number;
  bedrooms: number;
  bathrooms: number;
  certificate: string | null;
  price: number;
  predicted_price: number;
  market_segment: string | null;
  images: string[];
  ownerName: string | null;
};

export type HouseFilterParams = {
  minPrice: number;
  maxPrice: number;
  city?: string;
  marketSegment?: string;
};

export async function findRecommendedHousesAction(
  params: HouseFilterParams
): Promise<RecommendedHouse[]> {
  const conditions: SQL[] = [];

  if (Number.isFinite(params.minPrice) && params.minPrice > 0) {
    conditions.push(gte(houses.price, Math.floor(params.minPrice)));
  }

  if (Number.isFinite(params.maxPrice) && params.maxPrice > 0) {
    conditions.push(lte(houses.price, Math.ceil(params.maxPrice)));
  }

  if (params.city && params.city.trim() !== "") {
    conditions.push(eq(houses.city, params.city.trim()));
  }

  if (params.marketSegment && params.marketSegment.trim() !== "") {
    conditions.push(eq(houses.market_segment, params.marketSegment.trim()));
  }

  const rows = await db
    .select({
      id: houses.id,
      city: houses.city,
      district: houses.district,
      land_size_m2: houses.land_size_m2,
      building_size_m2: houses.building_size_m2,
      bedrooms: houses.bedrooms,
      bathrooms: houses.bathrooms,
      certificate: houses.certificate,
      price: houses.price,
      predicted_price: houses.predicted_price,
      market_segment: houses.market_segment,
      images: houses.images,
      ownerName: users.name,
    })
    .from(houses)
    .leftJoin(users, eq(houses.userId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(houses.createdAt))
    .limit(12);

  return rows;
}