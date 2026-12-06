import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/app/db";
import { houses } from "@/app/db/schema/houses";
import { getSession } from "@/app/lib/session";

const formatRp = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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

function DashboardSkeleton() {
  return (
    <div className="space-y-8 pb-12">
      <div className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

async function DashboardContent() {
  // 1. Cek session user yang sedang login
  const session = await getSession();
  if (!session) {
    redirect("/auth/login");
  }

  // 2. Ambil data rumah milik user ini dari PostgreSQL
  const myListings = await db
    .select()
    .from(houses)
    .where(eq(houses.userId, session.userId))
    .orderBy(desc(houses.createdAt));

  // 3. Hitung statistik real dari database
  const totalListings = myListings.length;
  const totalAssetValue = myListings.reduce((acc, item) => acc + item.price, 0);
  const avgPrice =
    totalListings > 0 ? Math.round(totalAssetValue / totalListings) : 0;

  const firstName = session.name.trim().split(/\s+/)[0];
  const initials = getInitials(session.name);

  // Server Action untuk menghapus iklan milik user sendiri
  async function deleteListingAction(formData: FormData) {
    "use server";
    const currentSession = await getSession();
    if (!currentSession) return;

    const houseId = Number(formData.get("houseId"));
    if (!houseId) return;

    await db
      .delete(houses)
      .where(
        and(eq(houses.id, houseId), eq(houses.userId, currentSession.userId))
      );

    revalidatePath("/dashboard");
    revalidatePath("/");
  }

  return (
    <div className="space-y-8 pb-12">
      {/* GREETING BANNER & USER INFO */}
      <div className="relative overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50/80 to-emerald-50/60 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-base font-extrabold text-white shadow-md shadow-blue-600/20">
              {initials}
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Halo,{" "}
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  {firstName}
                </span>
                !
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {session.email} • Kelola daftar properti dan pantau valuasi AI Anda
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/new-listing"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all hover:opacity-95"
          >
            + Jual Rumah
          </Link>
        </div>
      </div>

      {/* COLORFUL REAL STATS CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
            Iklan Aktif Saya
          </span>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {totalListings}
          </p>
          <p className="mt-1 text-xs text-slate-500">Unit properti terpasang</p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <span className="inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">
            Total Nilai Properti
          </span>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 truncate">
            {formatRp(totalAssetValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Akumulasi harga jual</p>
        </div>

        <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
          <span className="inline-block rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-600">
            Rata-rata Harga
          </span>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 truncate">
            {formatRp(avgPrice)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Per unit properti</p>
        </div>
      </div>

      {/* MY LISTINGS TABLE */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Iklan Rumah Saya
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar hunian yang Anda pasarkan di AmbaHouse
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {totalListings} unit
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Properti & Lokasi</th>
                <th className="px-6 py-3.5 font-semibold">Spesifikasi</th>
                <th className="px-6 py-3.5 font-semibold">Harga Jual</th>
                <th className="px-6 py-3.5 font-semibold">Segmen</th>
                <th className="px-6 py-3.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myListings.map((row) => {
                const coverImage = row.images?.[0];

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-blue-50/30 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        {coverImage ? (
                          <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                            <img
                              src={coverImage}
                              alt={`${row.district}, ${row.city}`}
                              className="h-full w-full object-cover"
                            />
                            {row.images.length > 1 && (
                              <span className="absolute bottom-1 right-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                +{row.images.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 text-indigo-500 text-lg">
                            🏠
                          </div>
                        )}

                        <div>
                          <p className="font-bold text-slate-900 capitalize">
                            {row.district}, {row.city}
                          </p>
                          <span className="mt-1 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                            {row.certificate ?? "Non-Sertifikat"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5 text-xs font-medium">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                          {row.land_size_m2}m² LT
                        </span>
                        <span className="rounded-md bg-violet-50 px-2 py-0.5 text-violet-700">
                          {row.building_size_m2}m² LB
                        </span>
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
                          {row.bedrooms} KT / {row.bathrooms} KM
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-extrabold text-blue-600">
                        {formatRp(row.price)}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Prediksi AI: {formatRp(row.predicted_price)}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSegmentBadgeStyle(
                          row.market_segment
                        )}`}
                      >
                        {row.market_segment ?? "-"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <form action={deleteListingAction}>
                        <input type="hidden" name="houseId" value={row.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100"
                        >
                          Hapus
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}

              {myListings.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-12 text-center text-slate-500"
                  >
                    Anda belum memasang iklan rumah. Klik{" "}
                    <Link
                      href="/dashboard/new-listing"
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      + Jual Rumah
                    </Link>{" "}
                    untuk mulai memprediksi harga dan memposting iklan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function UserDashboard() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}