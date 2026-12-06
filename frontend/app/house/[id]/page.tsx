import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/app/db";
import { houses } from "@/app/db/schema/houses";
import { users } from "@/app/db/schema/users";
import ImageGallery from "./image-gallery";

const formatRp = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

function getSegmentBadgeStyle(segment: string | null) {
  switch (segment) {
    case "Economy":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "High-End":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
}

function DetailSkeleton() {
  return (
    <div className="space-y-6 pb-12 animate-pulse">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="h-96 w-full rounded-2xl bg-slate-200" />
          <div className="h-48 w-full rounded-2xl bg-slate-100" />
        </div>
        <div className="space-y-4 lg:col-span-5">
          <div className="h-80 w-full rounded-2xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

async function HouseDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const houseId = Number(id);

  if (!Number.isInteger(houseId) || houseId <= 0) {
    notFound();
  }

  const [house] = await db
    .select({
      id: houses.id,
      title: houses.title,
      city: houses.city,
      district: houses.district,
      land_size_m2: houses.land_size_m2,
      building_size_m2: houses.building_size_m2,
      bedrooms: houses.bedrooms,
      bathrooms: houses.bathrooms,
      maid_bedrooms: houses.maid_bedrooms,
      maid_bathrooms: houses.maid_bathrooms,
      floors: houses.floors,
      electricity_va: houses.electricity_va,
      certificate: houses.certificate,
      price: houses.price,
      predicted_price: houses.predicted_price,
      market_segment: houses.market_segment,
      images: houses.images,
      createdAt: houses.createdAt,
      ownerName: users.name,
      ownerEmail: users.email,
    })
    .from(houses)
    .leftJoin(users, eq(houses.userId, users.id))
    .where(eq(houses.id, houseId))
    .limit(1);

  if (!house) {
    notFound();
  }

  const pricePerM2 =
    house.building_size_m2 > 0
      ? Math.round(house.price / house.building_size_m2)
      : 0;

  const diffFromAi = house.predicted_price - house.price;
  const diffPercent =
    house.predicted_price > 0
      ? Math.abs((diffFromAi / house.predicted_price) * 100).toFixed(1)
      : "0";

  const postedDate = house.createdAt
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(house.createdAt))
    : null;

  return (
    <div className="space-y-6 pb-14">
      {/* Navigasi Kembali */}
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-blue-300 hover:text-blue-600"
        >
          <span>&larr;</span>
          <span>Kembali ke Daftar Properti</span>
        </Link>

        {postedDate && (
          <span className="text-xs text-slate-400">
            Tayang sejak {postedDate}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* KOLOM KIRI: Galeri & Spesifikasi Lengkap */}
        <div className="space-y-6 lg:col-span-7">
          <ImageGallery images={house.images} title={house.title} />

          {/* Spesifikasi Lengkap */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-slate-900">
              Spesifikasi Properti
            </h2>

            {/* 4 Spesifikasi Utama */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-xs text-slate-500">Luas Tanah</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {house.land_size_m2} m²
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-xs text-slate-500">Luas Bangunan</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {house.building_size_m2} m²
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-xs text-slate-500">Kamar Tidur</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {house.bedrooms}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-xs text-slate-500">Kamar Mandi</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {house.bathrooms}
                </p>
              </div>
            </div>

            {/* Detail Tambahan */}
            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-sm">
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-500">Sertifikat</span>
                <span className="font-semibold uppercase text-slate-800">
                  {house.certificate ?? "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-500">Jumlah Lantai</span>
                <span className="font-semibold text-slate-800">
                  {house.floors ? `${house.floors} Lantai` : "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-500">Daya Listrik</span>
                <span className="font-semibold text-slate-800">
                  {house.electricity_va
                    ? `${house.electricity_va.toLocaleString("id-ID")} VA`
                    : "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-500">Kamar Tidur ART</span>
                <span className="font-semibold text-slate-800">
                  {house.maid_bedrooms != null ? house.maid_bedrooms : "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-500">Kamar Mandi ART</span>
                <span className="font-semibold text-slate-800">
                  {house.maid_bathrooms != null ? house.maid_bathrooms : "-"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: Ringkasan Harga, Valuasi AI & Penjual */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-5">
              {/* Badge Segmen & Sertifikat */}
              <div className="flex flex-wrap items-center gap-2">
                {house.market_segment && (
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${getSegmentBadgeStyle(
                      house.market_segment
                    )}`}
                  >
                    {house.market_segment}
                  </span>
                )}
                {house.certificate && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold uppercase text-slate-700">
                    {house.certificate}
                  </span>
                )}
              </div>

              {/* Judul & Lokasi */}
              <div className="space-y-2">
                <h1 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-900">
                  {house.title}
                </h1>
                <p className="flex items-center gap-1.5 text-sm font-medium capitalize text-slate-600">
                  <svg
                    className="h-4 w-4 shrink-0 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span>
                    Kec. {house.district}, {house.city}
                  </span>
                </p>
              </div>

              {/* Harga Penjual */}
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Harga Penawaran
                </p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight text-blue-600">
                  {formatRp(house.price)}
                </p>
                {pricePerM2 > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Estimasi {formatRp(pricePerM2)} / m² bangunan
                  </p>
                )}
              </div>

              {/* Transparansi Valuasi AI */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">
                    Estimasi Harga Wajar AI
                  </span>
                  <span className="font-bold text-slate-900">
                    {formatRp(house.predicted_price)}
                  </span>
                </div>

                {diffFromAi > 0 ? (
                  <p className="text-xs font-medium text-emerald-700">
                    ✓ Harga penawaran {diffPercent}% ({formatRp(diffFromAi)})
                    lebih rendah dari estimasi AI.
                  </p>
                ) : diffFromAi < 0 ? (
                  <p className="text-xs font-medium text-slate-600">
                    Harga penawaran {diffPercent}% (
                    {formatRp(Math.abs(diffFromAi))}) di atas estimasi tengah,
                    masih dalam rentang wajar pasar.
                  </p>
                ) : (
                  <p className="text-xs font-medium text-blue-700">
                    ✓ Harga penawaran sama persis dengan estimasi AI.
                  </p>
                )}
              </div>
            </div>

            {/* Kartu Penjual */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-700">
                  {(house.ownerName ?? "P").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {house.ownerName ?? "Pemilik Properti"}
                  </p>
                  <p className="text-xs text-slate-500">Penjual Terdaftar</p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                {house.ownerEmail && (
                  <a
                    href={`mailto:${house.ownerEmail}?subject=${encodeURIComponent(
                      `Tanya Properti: ${house.title}`
                    )}`}
                    className="flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700"
                  >
                    Hubungi Penjual via Email
                  </a>
                )}

                <Link
                  href="/prediksi"
                  className="flex w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Simulasi Harga Rumah Lain dengan AI
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HouseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <HouseDetailContent params={params} />
    </Suspense>
  );
}