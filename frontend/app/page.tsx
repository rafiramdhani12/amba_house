import { Suspense } from "react";
import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/app/db";
import { houses } from "@/app/db/schema/houses";
import { users } from "@/app/db/schema/users";

const ITEMS_PER_PAGE = 20;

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

function getVisiblePages(currentPage: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, "...", totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

function ListingsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div
          key={n}
          className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="h-40 w-full rounded-xl bg-slate-100" />
          <div className="h-6 w-2/3 rounded bg-slate-100" />
          <div className="h-4 w-1/2 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

async function PropertyListings({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const resolvedParams = await searchParams;
  const parsedPage = Number(resolvedParams?.page);
  const requestedPage =
    Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  // Hitung total seluruh data untuk menentukan jumlah halaman
  const [countResult] = await db.select({ total: count() }).from(houses);
  const totalItems = Number(countResult?.total ?? 0);

  if (totalItems === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
        <p className="text-base font-semibold text-slate-700">
          Belum ada properti yang dipublikasikan
        </p>
        <p className="text-sm text-slate-500">
          Jadilah yang pertama memprediksi harga dan memasang iklan rumah Anda.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard/new-listing"
            className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + Pasang Iklan Pertama
          </Link>
        </div>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  const listings = await db
    .select({
      id: houses.id,
      title: houses.title,
      city: houses.city,
      district: houses.district,
      land_size_m2: houses.land_size_m2,
      building_size_m2: houses.building_size_m2,
      bedrooms: houses.bedrooms,
      bathrooms: houses.bathrooms,
      certificate: houses.certificate,
      price: houses.price,
      market_segment: houses.market_segment,
      images: houses.images,
      ownerName: users.name,
    })
    .from(houses)
    .leftJoin(users, eq(houses.userId, users.id))
    .orderBy(desc(houses.createdAt))
    .limit(ITEMS_PER_PAGE)
    .offset(offset);

  const startItem = offset + 1;
  const endItem = Math.min(offset + listings.length, totalItems);
  const visiblePages = getVisiblePages(currentPage, totalPages);

  return (
    <div className="space-y-8">
      {/* Info Jumlah Item */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-500">
        <p>
          Menampilkan{" "}
          <span className="font-semibold text-slate-800">
            {startItem}–{endItem}
          </span>{" "}
          dari{" "}
          <span className="font-semibold text-slate-800">{totalItems}</span>{" "}
          properti
        </p>
        <p>
          Halaman{" "}
          <span className="font-semibold text-slate-800">{currentPage}</span>{" "}
          dari{" "}
          <span className="font-semibold text-slate-800">{totalPages}</span>
        </p>
      </div>

      {/* Grid Kartu Rumah */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {listings.map((house) => {
          const coverImage = house.images?.[0];
          return (
            <Link
              href={`/house/${house.id}`}
              key={house.id}
              className="group flex flex-col rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-sm hover:border-blue-300 hover:shadow-xl hover:shadow-blue-900/5 hover:-translate-y-0.5 transition-all duration-300"
            >
              {/* Image Container */}
              <div className="relative w-full h-52 bg-gradient-to-br from-blue-100 via-indigo-100 to-purple-100 overflow-hidden">
                {coverImage ? (
                  <img
                    src={coverImage}
                    alt={`Rumah di ${house.district}, ${house.city}`}
                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-indigo-400">
                    <span className="text-3xl font-bold">🏠</span>
                    <span className="text-xs font-medium mt-1">
                      Belum ada foto
                    </span>
                  </div>
                )}

                {house.certificate && (
                  <div className="absolute top-3 left-3 bg-white/95 text-slate-800 px-3 py-1 rounded-full text-xs font-bold uppercase shadow-sm backdrop-blur-sm">
                    {house.certificate}
                  </div>
                )}

                {house.market_segment && (
                  <div
                    className={`absolute top-3 right-3 border px-3 py-1 rounded-full text-xs font-semibold shadow-sm ${getSegmentBadgeStyle(
                      house.market_segment
                    )}`}
                  >
                    {house.market_segment}
                  </div>
                )}

                {house.images.length > 1 && (
                  <div className="absolute bottom-3 right-3 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-medium text-white">
                    +{house.images.length - 1} foto
                  </div>
                )}
              </div>

              {/* Card Content */}
              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-2">
                  <p className="text-xl font-extrabold tracking-tight text-blue-600">
                    {formatRp(house.price)}
                  </p>

                  <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-900 group-hover:text-blue-700 transition-colors">
                    {house.title}
                  </h3>

                  <div className="space-y-1 pt-0.5 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5 font-medium capitalize text-slate-600">
                      <svg
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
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
                      <span className="truncate">
                        {house.district}, {house.city}
                      </span>
                    </p>

                    {house.ownerName && (
                      <p className="truncate pl-5 text-slate-400">
                        Oleh {house.ownerName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Spesifikasi Netral & Seragam */}
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-slate-500">
                    <span>K. Tidur</span>
                    <span className="font-bold text-slate-800">
                      {house.bedrooms}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-slate-500">
                    <span>K. Mandi</span>
                    <span className="font-bold text-slate-800">
                      {house.bathrooms}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-slate-500">
                    <span>L. Tanah</span>
                    <span className="font-bold text-slate-800">
                      {house.land_size_m2} m²
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-slate-500">
                    <span>L. Bangunan</span>
                    <span className="font-bold text-slate-800">
                      {house.building_size_m2} m²
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Kontrol Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Navigasi Halaman Properti"
          className="flex flex-wrap items-center justify-center gap-2 pt-4"
        >
          {currentPage > 1 ? (
            <Link
              href={currentPage - 1 === 1 ? "/" : `/?page=${currentPage - 1}`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-blue-300 hover:text-blue-600"
            >
              &larr; Sebelumnya
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-xl border border-slate-100 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-400">
              &larr; Sebelumnya
            </span>
          )}

          <div className="flex items-center gap-1.5">
            {visiblePages.map((page, idx) =>
              page === "..." ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-2.5 py-2 text-sm font-semibold text-slate-400"
                >
                  ...
                </span>
              ) : (
                <Link
                  key={page}
                  href={page === 1 ? "/" : `/?page=${page}`}
                  aria-current={page === currentPage ? "page" : undefined}
                  className={`min-w-[40px] rounded-xl px-3.5 py-2 text-center text-sm font-bold transition-all ${
                    page === currentPage
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600"
                  }`}
                >
                  {page}
                </Link>
              )
            )}
          </div>

          {currentPage < totalPages ? (
            <Link
              href={`/?page=${currentPage + 1}`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-blue-300 hover:text-blue-600"
            >
              Berikutnya &rarr;
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-xl border border-slate-100 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-400">
              Berikutnya &rarr;
            </span>
          )}
        </nav>
      )}
    </div>
  );
}

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <div className="flex flex-col gap-10 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-br from-blue-50 via-indigo-50/80 to-emerald-50/70 p-8 sm:p-10 shadow-sm">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 text-xs font-semibold text-indigo-600 shadow-sm border border-indigo-100">
            ✨ Valuasi Properti Jabodetabek Berbasis AI
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Temukan Hunian Impian dengan{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 bg-clip-text text-transparent">
              Harga Transparan
            </span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Setiap properti yang tayang telah diverifikasi rentang harga
            wajarnya menggunakan model Machine Learning kami.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href="/prediksi"
              className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:opacity-95 transition-all"
            >
              Prediksi Harga Sekarang
            </Link>
            <Link
              href="/dashboard/new-listing"
              className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-800 border border-slate-200 shadow-sm hover:border-blue-300 hover:text-blue-600 transition-colors"
            >
              + Pasang Iklan Rumah
            </Link>
          </div>
        </div>
      </section>

      {/* Listing Grid */}
      <section>
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900">
            Listing Properti Terbaru
          </h2>
        </div>

        <Suspense fallback={<ListingsSkeleton />}>
          <PropertyListings searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}