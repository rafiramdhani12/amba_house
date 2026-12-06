"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchFormOptions,
  predictHouseAction,
  type FormOptions,
  type HouseFeatureInput,
  type PredictionResult,
} from "@/app/dashboard/new-listing/actions";
import {
  findRecommendedHousesAction,
  type RecommendedHouse,
} from "./actions";

const LISTRIK = [
  450, 900, 1300, 2200, 3500, 4400, 5500, 6600, 7700, 10000, 11000, 13200,
  16500,
];

const SEGMENT_STYLE: Record<string, string> = {
  Economy: "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Mid Class": "bg-indigo-100 text-indigo-800 border-indigo-200",
  "High-End": "bg-amber-100 text-amber-800 border-amber-200",
};

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";

const formatRp = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

const formatCompactRp = (val: number) => {
  if (val >= 1_000_000_000) {
    return `Rp ${(val / 1_000_000_000).toFixed(2).replace(/\.00$/, "")} M`;
  }
  if (val >= 1_000_000) {
    return `Rp ${Math.round(val / 1_000_000)} jt`;
  }
  return formatRp(val);
};

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label} {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function SectionCard({
  step,
  badgeClass,
  title,
  subtitle,
  children,
}: {
  step: string;
  badgeClass: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${badgeClass}`}
        >
          {step}
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

export default function PrediksiPage() {
  const [opts, setOpts] = useState<FormOptions>({
    cities: [],
    districts_by_city: {},
    certificates: [],
  });

  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [landSize, setLandSize] = useState("");
  const [buildingSize, setBuildingSize] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");

  // Field opsional
  const [floors, setFloors] = useState("");
  const [electricityVa, setElectricityVa] = useState("");
  const [certificate, setCertificate] = useState("");
  const [maidBedrooms, setMaidBedrooms] = useState("");
  const [maidBathrooms, setMaidBathrooms] = useState("");

  // State prediksi AI
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");

  // State filter rekomendasi dinamis dari hasil AI
  const [minPriceFilter, setMinPriceFilter] = useState("");
  const [maxPriceFilter, setMaxPriceFilter] = useState("");
  const [filterSameCity, setFilterSameCity] = useState(false);
  const [filterSameSegment, setFilterSameSegment] = useState(false);
  const [activePreset, setActivePreset] = useState<
    "up_to_est" | "ai_range" | "around_20" | "custom"
  >("up_to_est");
  const [recommendedHouses, setRecommendedHouses] = useState<
    RecommendedHouse[]
  >([]);
  const [loadingHouses, setLoadingHouses] = useState(false);

  useEffect(() => {
    fetchFormOptions()
      .then((data) => {
        setOpts(data);
        if (data.cities.length === 0) {
          setError(
            "Tidak dapat memuat daftar lokasi. Pastikan server FastAPI aktif."
          );
        }
      })
      .catch(() =>
        setError("Tidak bisa terhubung ke server prediksi. Coba lagi nanti.")
      );
  }, []);

  const districts = city ? (opts.districts_by_city[city] ?? []) : [];
  const isReady =
    Boolean(city.trim()) &&
    Boolean(district.trim()) &&
    Number(landSize) > 0 &&
    Number(buildingSize) > 0 &&
    Number(bedrooms) >= 1 &&
    Number(bathrooms) >= 1;

  async function queryMatchingHouses(
    minVal: number,
    maxVal: number,
    sameCity: boolean,
    sameSegment: boolean,
    aiData: PredictionResult
  ) {
    setLoadingHouses(true);
    try {
      const housesFound = await findRecommendedHousesAction({
        minPrice: minVal,
        maxPrice: maxVal,
        city: sameCity ? aiData.resolved_location.city : undefined,
        marketSegment: sameSegment ? aiData.market_segment : undefined,
      });
      setRecommendedHouses(housesFound);
    } finally {
      setLoadingHouses(false);
    }
  }

  async function handlePredict(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!isReady) return;

    setLoading(true);
    setError("");
    setResult(null);

    const payload: HouseFeatureInput = {
      city: city.trim(),
      district: district.trim(),
      land_size_m2: Number(landSize),
      building_size_m2: Number(buildingSize),
      bedrooms: Number(bedrooms),
      bathrooms: Number(bathrooms),
      floors: floors === "" ? null : Number(floors),
      electricity_va: electricityVa === "" ? null : Number(electricityVa),
      certificate: certificate === "" ? null : certificate,
      maid_bedrooms: maidBedrooms === "" ? null : Number(maidBedrooms),
      maid_bathrooms: maidBathrooms === "" ? null : Number(maidBathrooms),
    };

    const res = await predictHouseAction(payload);
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    const aiData = res.data;
    setResult(aiData);

    // Default dinamis: dari batas bawah model (low_rp) hingga estimasi AI (estimated_price_rp)
    const defaultMin = aiData.price_range_rp.low_rp;
    const defaultMax = aiData.estimated_price_rp;

    setActivePreset("up_to_est");
    setMinPriceFilter(String(defaultMin));
    setMaxPriceFilter(String(defaultMax));
    setFilterSameCity(false);
    setFilterSameSegment(false);

    await queryMatchingHouses(defaultMin, defaultMax, false, false, aiData);
  }

  async function applyPreset(
    preset: "up_to_est" | "ai_range" | "around_20"
  ) {
    if (!result) return;

    let nextMin = result.price_range_rp.low_rp;
    let nextMax = result.estimated_price_rp;

    if (preset === "ai_range") {
      nextMin = result.price_range_rp.low_rp;
      nextMax = result.price_range_rp.high_rp;
    } else if (preset === "around_20") {
      nextMin = Math.round(result.estimated_price_rp * 0.8);
      nextMax = Math.round(result.estimated_price_rp * 1.2);
    }

    setActivePreset(preset);
    setMinPriceFilter(String(nextMin));
    setMaxPriceFilter(String(nextMax));

    await queryMatchingHouses(
      nextMin,
      nextMax,
      filterSameCity,
      filterSameSegment,
      result
    );
  }

  async function handleManualFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;

    const minVal = Number(minPriceFilter) || 0;
    const maxVal = Number(maxPriceFilter) || 0;

    setActivePreset("custom");
    await queryMatchingHouses(
      minVal,
      maxVal,
      filterSameCity,
      filterSameSegment,
      result
    );
  }

  return (
    <div className="space-y-10 pb-14">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50/80 to-emerald-50/70 p-6 sm:p-8 shadow-sm">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 text-xs font-semibold text-indigo-600 shadow-sm border border-indigo-100">
            ✨ Simulasi Valuasi & Rekomendasi AI
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Cek Estimasi{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 bg-clip-text text-transparent">
              Harga Wajar Rumah
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Hitung estimasi harga pasar berdasarkan spesifikasi rumah, lalu
            temukan listing properti serupa yang sesuai dengan budget tersebut.
          </p>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-600">
          <strong>Perhatian:</strong> {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* BAGIAN KIRI: Form Input */}
        <form onSubmit={handlePredict} className="space-y-6 lg:col-span-7">
          <SectionCard
            step="1"
            badgeClass="bg-blue-100 text-blue-700"
            title="Lokasi Properti"
            subtitle="Pilih kota dan kecamatan di wilayah Jabodetabek"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Kota / Kabupaten" required>
                <select
                  className={INPUT_CLASS}
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setDistrict("");
                    setResult(null);
                  }}
                  required
                >
                  <option value="">-- Pilih Kota --</option>
                  {opts.cities.map((c) => (
                    <option key={c} value={c}>
                      {c.toUpperCase()}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Kecamatan" required>
                <select
                  className={INPUT_CLASS}
                  value={district}
                  disabled={!city}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    setResult(null);
                  }}
                  required
                >
                  <option value="">-- Pilih Kecamatan --</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d.toUpperCase()}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </SectionCard>

          <SectionCard
            step="2"
            badgeClass="bg-emerald-100 text-emerald-700"
            title="Spesifikasi Utama"
            subtitle="Data inti luas dan jumlah ruangan"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Luas Tanah (m²)" required>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  step="any"
                  placeholder="Contoh: 90"
                  className={INPUT_CLASS}
                  value={landSize}
                  onChange={(e) => {
                    setLandSize(e.target.value);
                    setResult(null);
                  }}
                  required
                />
              </Field>

              <Field label="Luas Bangunan (m²)" required>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  step="any"
                  placeholder="Contoh: 70"
                  className={INPUT_CLASS}
                  value={buildingSize}
                  onChange={(e) => {
                    setBuildingSize(e.target.value);
                    setResult(null);
                  }}
                  required
                />
              </Field>

              <Field label="Kamar Tidur" required>
                <input
                  type="number"
                  min={1}
                  max={10}
                  placeholder="Contoh: 3"
                  className={INPUT_CLASS}
                  value={bedrooms}
                  onChange={(e) => {
                    setBedrooms(e.target.value);
                    setResult(null);
                  }}
                  required
                />
              </Field>

              <Field label="Kamar Mandi" required>
                <input
                  type="number"
                  min={1}
                  max={10}
                  placeholder="Contoh: 2"
                  className={INPUT_CLASS}
                  value={bathrooms}
                  onChange={(e) => {
                    setBathrooms(e.target.value);
                    setResult(null);
                  }}
                  required
                />
              </Field>
            </div>
          </SectionCard>

          <SectionCard
            step="3"
            badgeClass="bg-violet-100 text-violet-700"
            title="Detail Tambahan (Opsional)"
            subtitle="Kosongkan jika tidak diketahui, model akan mengestimasi otomatis"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Jumlah Lantai">
                <input
                  type="number"
                  min={1}
                  max={10}
                  step="0.5"
                  placeholder="Contoh: 2"
                  className={INPUT_CLASS}
                  value={floors}
                  onChange={(e) => {
                    setFloors(e.target.value);
                    setResult(null);
                  }}
                />
              </Field>

              <Field label="Daya Listrik (VA)">
                <select
                  className={INPUT_CLASS}
                  value={electricityVa}
                  onChange={(e) => {
                    setElectricityVa(e.target.value);
                    setResult(null);
                  }}
                >
                  <option value="">Tidak tahu</option>
                  {LISTRIK.map((v) => (
                    <option key={v} value={v}>
                      {v.toLocaleString("id-ID")} VA
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Sertifikat">
                <select
                  className={INPUT_CLASS}
                  value={certificate}
                  onChange={(e) => {
                    setCertificate(e.target.value);
                    setResult(null);
                  }}
                >
                  <option value="">Tidak tahu</option>
                  {opts.certificates.map((cert) => (
                    <option key={cert} value={cert}>
                      {cert.toUpperCase()}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Kamar Tidur ART">
                <input
                  type="number"
                  min={0}
                  max={10}
                  placeholder="0"
                  className={INPUT_CLASS}
                  value={maidBedrooms}
                  onChange={(e) => {
                    setMaidBedrooms(e.target.value);
                    setResult(null);
                  }}
                />
              </Field>

              <Field label="Kamar Mandi ART">
                <input
                  type="number"
                  min={0}
                  max={10}
                  placeholder="0"
                  className={INPUT_CLASS}
                  value={maidBathrooms}
                  onChange={(e) => {
                    setMaidBathrooms(e.target.value);
                    setResult(null);
                  }}
                />
              </Field>
            </div>
          </SectionCard>

          {/* Tombol Submit Mobile */}
          <button
            type="submit"
            disabled={!isReady || loading}
            className="block w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 py-3.5 text-center text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none lg:hidden"
          >
            {loading ? "Menghitung Estimasi..." : "✨ Hitung Estimasi Harga"}
          </button>
        </form>

        {/* BAGIAN KANAN: Panel Hasil Prediksi (Sticky) */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-blue-100 bg-white p-6 shadow-xl shadow-blue-900/5 sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Hasil Analisis AI
              </h2>
              {result && (
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    SEGMENT_STYLE[result.market_segment] ??
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {result.market_segment}
                </span>
              )}
            </div>

            {!result && !loading ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-100 bg-blue-50/30 py-12 px-5 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                  🏡
                </span>
                <p className="text-sm font-semibold text-slate-700">
                  Siap Menghitung Valuasi
                </p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Lengkapi seluruh kolom bertanda (
                  <span className="text-rose-500">*</span>), lalu tekan tombol
                  di bawah untuk melihat estimasi harga & rekomendasi rumah.
                </p>
              </div>
            ) : loading ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl bg-slate-50 py-12 text-center">
                <div className="mb-3 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
                <p className="text-sm font-semibold text-slate-700">
                  Menganalisis data properti...
                </p>
              </div>
            ) : result ? (
              <div className="mt-5 space-y-5">
                <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-indigo-50/80 to-emerald-50/60 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Estimasi Harga Wajar
                  </p>
                  <p className="mt-1 text-3xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                    {formatRp(result.estimated_price_rp)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-600 capitalize">
                    Lokasi: {result.resolved_location.district},{" "}
                    {result.resolved_location.city}
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                  <p className="text-xs font-semibold text-emerald-700">
                    Rentang Harga Wajar Pasar
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900">
                    {formatRp(result.price_range_rp.low_rp)} –{" "}
                    {formatRp(result.price_range_rp.high_rp)}
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                  <span className="text-slate-600">Harga / m² Bangunan</span>
                  <span className="font-bold text-slate-900">
                    {formatRp(result.price_per_m2_rp)}
                  </span>
                </div>

                <Link
                  href="/dashboard/new-listing"
                  className="flex w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  Ingin menjual rumah ini? Pasang Iklan &rarr;
                </Link>
              </div>
            ) : null}

            {/* Tombol Submit Desktop */}
            <button
              type="button"
              onClick={() => handlePredict()}
              disabled={!isReady || loading}
              className="mt-6 hidden w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 py-3.5 text-center text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none lg:block"
            >
              {loading ? "Menghitung Estimasi..." : "✨ Hitung Estimasi Harga"}
            </button>

            {!isReady && (
              <p className="mt-3 hidden text-center text-xs text-slate-400 lg:block">
                Isi semua kolom wajib (<span className="text-rose-500">*</span>)
                untuk mengaktifkan tombol prediksi.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* SECTION REKOMENDASI DINAMIS DARI HASIL AI */}
      {result && (
        <section className="space-y-6 pt-4 border-t border-slate-200/80">
          <div className="rounded-3xl border border-indigo-100 bg-white p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  🎯 Filter Dinamis Berbasis Prediksi AI
                </span>
                <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900">
                  Properti Serupa di Sekitar{" "}
                  <span className="text-blue-600">
                    {formatCompactRp(result.estimated_price_rp)}
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Menampilkan rumah dari database yang berada di rentang harga
                  hasil kalkulasi AI.
                </p>
              </div>

              <span className="self-start sm:self-center rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700">
                {recommendedHouses.length} unit ditemukan
              </span>
            </div>

            {/* Preset Chips Dinamis */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 mr-1">
                Preset AI:
              </span>

              <button
                type="button"
                onClick={() => applyPreset("up_to_est")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
                  activePreset === "up_to_est"
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300"
                }`}
              >
                Hingga Estimasi ({formatCompactRp(result.price_range_rp.low_rp)}{" "}
                – {formatCompactRp(result.estimated_price_rp)})
              </button>

              <button
                type="button"
                onClick={() => applyPreset("ai_range")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
                  activePreset === "ai_range"
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300"
                }`}
              >
                Rentang Penuh AI ({formatCompactRp(result.price_range_rp.low_rp)}{" "}
                – {formatCompactRp(result.price_range_rp.high_rp)})
              </button>

              <button
                type="button"
                onClick={() => applyPreset("around_20")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
                  activePreset === "around_20"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300"
                }`}
              >
                Sekitar ±20% (
                {formatCompactRp(Math.round(result.estimated_price_rp * 0.8))} –{" "}
                {formatCompactRp(Math.round(result.estimated_price_rp * 1.2))})
              </button>
            </div>

            {/* Form Custom Min/Max & Toggle Kota/Segmen */}
            <form
              onSubmit={handleManualFilterSubmit}
              className="grid grid-cols-1 gap-4 rounded-2xl bg-slate-50/80 p-4 border border-slate-100 sm:grid-cols-12 sm:items-end"
            >
              <div className="sm:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-600">
                  Harga Minimum (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minPriceFilter}
                  onChange={(e) => setMinPriceFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-600">
                  Harga Maksimum (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPriceFilter}
                  onChange={(e) => setMaxPriceFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !filterSameCity;
                    setFilterSameCity(next);
                    queryMatchingHouses(
                      Number(minPriceFilter) || 0,
                      Number(maxPriceFilter) || 0,
                      next,
                      filterSameSegment,
                      result
                    );
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                    filterSameCity
                      ? "border-blue-300 bg-blue-100 text-blue-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {filterSameCity ? "✓ " : "+ "}Kota:{" "}
                  {result.resolved_location.city}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !filterSameSegment;
                    setFilterSameSegment(next);
                    queryMatchingHouses(
                      Number(minPriceFilter) || 0,
                      Number(maxPriceFilter) || 0,
                      filterSameCity,
                      next,
                      result
                    );
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    filterSameSegment
                      ? "border-indigo-300 bg-indigo-100 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {filterSameSegment ? "✓ " : "+ "}Segmen:{" "}
                  {result.market_segment}
                </button>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={loadingHouses}
                  className="w-full rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {loadingHouses ? "Mencari..." : "Filter"}
                </button>
              </div>
            </form>
          </div>

          {/* Grid Hasil Rumah dari Database */}
          {loadingHouses ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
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
          ) : recommendedHouses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <p className="text-base font-bold text-slate-800">
                Belum ada properti di database pada rentang{" "}
                {formatCompactRp(Number(minPriceFilter) || 0)} –{" "}
                {formatCompactRp(Number(maxPriceFilter) || 0)}
              </p>
              <p className="text-xs sm:text-sm text-slate-500">
                Coba perluas ke rentang penuh AI atau matikan filter kota/segmen
                spesifik.
              </p>
              {activePreset !== "ai_range" && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => applyPreset("ai_range")}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Tampilkan Rentang Penuh AI (
                    {formatCompactRp(result.price_range_rp.low_rp)} –{" "}
                    {formatCompactRp(result.price_range_rp.high_rp)})
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recommendedHouses.map((house) => {
                const coverImage = house.images?.[0];
                const diffFromEstimate =
                  result.estimated_price_rp - house.price;

                return (
                  <div
                    key={house.id}
                    className="group flex flex-col rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-sm hover:shadow-xl hover:shadow-blue-900/5 hover:-translate-y-0.5 transition-all duration-300"
                  >
                    <div className="relative w-full h-48 bg-gradient-to-br from-blue-100 via-indigo-100 to-purple-100 overflow-hidden">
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
                        <div className="absolute top-3 left-3 bg-white/95 text-slate-800 px-3 py-1 rounded-full text-xs font-bold uppercase shadow-sm">
                          {house.certificate}
                        </div>
                      )}

                      {house.market_segment && (
                        <div
                          className={`absolute top-3 right-3 border px-3 py-1 rounded-full text-xs font-semibold shadow-sm ${
                            SEGMENT_STYLE[house.market_segment] ??
                            "bg-indigo-50 text-indigo-700 border-indigo-200"
                          }`}
                        >
                          {house.market_segment}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col p-5 flex-1 justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            {formatRp(house.price)}
                          </h3>
                        </div>

                        {diffFromEstimate > 0 ? (
                          <span className="mt-1 inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Lebih hemat {formatCompactRp(diffFromEstimate)} dari
                            estimasi
                          </span>
                        ) : diffFromEstimate < 0 ? (
                          <span className="mt-1 inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                            +{formatCompactRp(Math.abs(diffFromEstimate))} di
                            atas estimasi
                          </span>
                        ) : (
                          <span className="mt-1 inline-block rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            Sama persis dengan estimasi AI
                          </span>
                        )}

                        <p className="text-sm font-semibold text-slate-700 mt-2 capitalize">
                          {house.district}, {house.city}
                        </p>
                        {house.ownerName && (
                          <p className="text-xs text-slate-400 mt-0.5">
                            Penjual: {house.ownerName}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs font-medium border-t border-slate-100 pt-4">
                        <div className="rounded-lg bg-blue-50/80 text-blue-700 px-3 py-1.5">
                          <span className="font-bold">{house.bedrooms}</span> KT
                        </div>
                        <div className="rounded-lg bg-cyan-50/80 text-cyan-700 px-3 py-1.5">
                          <span className="font-bold">{house.bathrooms}</span> KM
                        </div>
                        <div className="rounded-lg bg-emerald-50/80 text-emerald-700 px-3 py-1.5">
                          <span className="font-bold">
                            {house.land_size_m2}
                          </span>{" "}
                          m² LT
                        </div>
                        <div className="rounded-lg bg-violet-50/80 text-violet-700 px-3 py-1.5">
                          <span className="font-bold">
                            {house.building_size_m2}
                          </span>{" "}
                          m² LB
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}