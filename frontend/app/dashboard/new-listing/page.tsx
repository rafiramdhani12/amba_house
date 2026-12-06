import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/session";
import { fetchFormOptions } from "./actions";
import NewListingForm from "./new-listing-form";

function NewListingSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      <div className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

async function NewListingContent() {
  const session = await getSession();
  if (!session) {
    redirect("/auth/login");
  }

  const options = await fetchFormOptions();

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50/80 to-emerald-50/60 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-indigo-600 shadow-sm border border-indigo-100">
              ✨ AI Price Guardrail
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Pasang Iklan{" "}
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Rumah Baru
              </span>
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Isi spesifikasi properti untuk mendapatkan estimasi harga wajar
              dari AI sebelum mempublikasikan iklan Anda.
            </p>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-blue-300 hover:text-blue-600"
          >
            &larr; Dashboard
          </Link>
        </div>
      </div>

      <NewListingForm options={options} />
    </div>
  );
}

export default function NewListing() {
  return (
    <Suspense fallback={<NewListingSkeleton />}>
      <NewListingContent />
    </Suspense>
  );
}