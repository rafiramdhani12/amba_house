"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/app/db";
import { houses } from "@/app/db/schema/houses";
import { getSession } from "@/app/lib/session";

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://127.0.0.1:8000";

const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB per foto

export type FormOptions = {
  cities: string[];
  districts_by_city: Record<string, string[]>;
  certificates: string[];
};

// Khusus 11 fitur model ML FastAPI (tanpa title)
export type HouseFeatureInput = {
  city: string;
  district: string;
  land_size_m2: number;
  building_size_m2: number;
  bedrooms: number;
  bathrooms: number;
  maid_bedrooms?: number | null;
  maid_bathrooms?: number | null;
  floors?: number | null;
  electricity_va?: number | null;
  certificate?: string | null;
};

export type PredictionResult = {
  estimated_price_rp: number;
  price_range_rp: {
    low_rp: number;
    high_rp: number;
  };
  price_per_m2_rp: number;
  market_segment: string;
  resolved_location: {
    city: string;
    district: string;
  };
};

export async function fetchFormOptions(): Promise<FormOptions> {
  try {
    const res = await fetch(`${FASTAPI_URL}/options`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { cities: [], districts_by_city: {}, certificates: [] };
    }
    return await res.json();
  } catch {
    return { cities: [], districts_by_city: {}, certificates: [] };
  }
}

export async function predictHouseAction(
  input: HouseFeatureInput
): Promise<{ ok: true; data: PredictionResult } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${FASTAPI_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const detail = Array.isArray(errBody?.detail)
        ? errBody.detail.map((d: { msg?: string }) => d.msg).join(", ")
        : errBody?.detail;

      return {
        ok: false,
        error: detail ?? "Input tidak valid atau gagal memprediksi harga.",
      };
    }

    const data: PredictionResult = await res.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: "Server FastAPI tidak dapat dihubungi. Pastikan backend aktif.",
    };
  }
}

function parseOptionalNumber(val: FormDataEntryValue | null): number | null {
  if (val === null) return null;
  const str = String(val).trim();
  if (!str) return null;
  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}

export async function createHousePostAction(
  formData: FormData
): Promise<{ ok: false; error: string }> {
  const session = await getSession();
  if (!session) {
    return { ok: false, error: "Sesi berakhir. Silakan login kembali." };
  }

  const title = String(formData.get("title") ?? "").trim();
  if (!title) {
    return { ok: false, error: "Judul iklan wajib diisi." };
  }

  const features: HouseFeatureInput = {
    city: String(formData.get("city") ?? "").trim(),
    district: String(formData.get("district") ?? "").trim(),
    land_size_m2: Number(formData.get("land_size_m2")),
    building_size_m2: Number(formData.get("building_size_m2")),
    bedrooms: Number(formData.get("bedrooms")),
    bathrooms: Number(formData.get("bathrooms")),
    maid_bedrooms: parseOptionalNumber(formData.get("maid_bedrooms")),
    maid_bathrooms: parseOptionalNumber(formData.get("maid_bathrooms")),
    floors: parseOptionalNumber(formData.get("floors")),
    electricity_va: parseOptionalNumber(formData.get("electricity_va")),
    certificate: String(formData.get("certificate") ?? "").trim() || null,
  };

  const userPrice = Number(formData.get("userPrice"));
  if (!Number.isFinite(userPrice) || userPrice <= 0) {
    return { ok: false, error: "Nominal harga jual tidak valid." };
  }

  // 1. Validasi ulang batas harga ke FastAPI
  const pred = await predictHouseAction(features);
  if (!pred.ok) {
    return { ok: false, error: pred.error };
  }

  const {
    estimated_price_rp,
    price_range_rp,
    market_segment,
    resolved_location,
  } = pred.data;
  const { low_rp, high_rp } = price_range_rp;

  if (userPrice < low_rp || userPrice > high_rp) {
    return {
      ok: false,
      error: `Harga Rp ${userPrice.toLocaleString("id-ID")} melewati batas prediksi model (Rp ${low_rp.toLocaleString("id-ID")} – Rp ${high_rp.toLocaleString("id-ID")}).`,
    };
  }

  // 2. Validasi & simpan gambar ke folder public/uploads/houses
  const rawFiles = formData
    .getAll("images")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (rawFiles.length > MAX_FILES) {
    return { ok: false, error: `Maksimal upload ${MAX_FILES} foto.` };
  }

  for (const file of rawFiles) {
    if (!ALLOWED_MIME_EXT[file.type]) {
      return {
        ok: false,
        error: `Format file "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WEBP.`,
      };
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        ok: false,
        error: `Ukuran file "${file.name}" melebihi batas 5 MB.`,
      };
    }
  }

  const savedImagePaths: string[] = [];
  if (rawFiles.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "houses");
    await mkdir(uploadDir, { recursive: true });

    for (const file of rawFiles) {
      const ext = ALLOWED_MIME_EXT[file.type];
      const fileName = `${randomUUID()}${ext}`;
      const filePath = path.join(uploadDir, fileName);

      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(filePath, buffer);

      savedImagePaths.push(`/uploads/houses/${fileName}`);
    }
  }

  // 3. Simpan ke PostgreSQL
  try {
    await db.insert(houses).values({
      title,
      city: resolved_location.city,
      district: resolved_location.district,
      land_size_m2: features.land_size_m2,
      building_size_m2: features.building_size_m2,
      bedrooms: features.bedrooms,
      bathrooms: features.bathrooms,
      maid_bedrooms: features.maid_bedrooms ?? null,
      maid_bathrooms: features.maid_bathrooms ?? null,
      floors: features.floors ?? null,
      electricity_va: features.electricity_va
        ? Math.round(features.electricity_va)
        : null,
      certificate: features.certificate || null,
      price: Math.round(userPrice),
      predicted_price: estimated_price_rp,
      market_segment,
      images: savedImagePaths,
      userId: session.userId,
    });
  } catch {
    return {
      ok: false,
      error: "Gagal menyimpan data rumah ke database. Coba lagi.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/");
  redirect("/dashboard");
}