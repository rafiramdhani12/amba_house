/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  predictHouseAction,
  createHousePostAction,
  type FormOptions,
  type HouseFeatureInput,
  type PredictionResult,
} from "./actions";

const formatRp = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

function getSegmentBadgeStyle(segment: string) {
  switch (segment) {
    case "Economy":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "High-End":
      return "bg-amber-100 text-amber-800 border-amber-200";
    default:
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
  }
}

export default function NewListingForm({ options }: { options: FormOptions }) {
  const defaultCity = options.cities[0] ?? "";
  const defaultDistrict = defaultCity
    ? (options.districts_by_city[defaultCity]?.[0] ?? "")
    : "";

  const [title, setTitle] = useState("");
  const [city, setCity] = useState(defaultCity);
  const [district, setDistrict] = useState(defaultDistrict);
  const [landSize, setLandSize] = useState("90");
  const [buildingSize, setBuildingSize] = useState("70");
  const [bedrooms, setBedrooms] = useState("3");
  const [bathrooms, setBathrooms] = useState("2");

  // 5 input opsional
  const [maidBedrooms, setMaidBedrooms] = useState("");
  const [maidBathrooms, setMaidBathrooms] = useState("");
  const [floors, setFloors] = useState("");
  const [electricityVa, setElectricityVa] = useState("");
  const [certificate, setCertificate] = useState("");

  // State multi-image upload
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  // State hasil prediksi & harga jual user
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [userPrice, setUserPrice] = useState("");
  const [isPredicting, setIsPredicting] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Buat preview URL setiap kali selectedFiles berubah
  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  const availableDistricts = city
    ? (options.districts_by_city[city] ?? [])
    : [];

  const resetPrediction = () => {
    if (prediction) {
      setPrediction(null);
      setUserPrice("");
    }
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    if (incoming.length === 0) return;

    setError(null);
    setSelectedFiles((prev) => {
      const combined = [...prev, ...incoming];
      if (combined.length > 5) {
        setError("Maksimal 5 foto yang dapat diunggah.");
        return combined.slice(0, 5);
      }
      return combined;
    });

    // Reset input value supaya file yang sama bisa dipilih ulang jika sempat dihapus
    e.target.value = "";
  };

  const handleRemoveImage = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Hanya berisi fitur fisik & lokasi yang dibutuhkan model FastAPI
  const buildPayload = (): HouseFeatureInput => ({
    city: city.trim(),
    district: district.trim(),
    land_size_m2: Number(landSize),
    building_size_m2: Number(buildingSize),
    bedrooms: Number(bedrooms),
    bathrooms: Number(bathrooms),
    maid_bedrooms: maidBedrooms === "" ? null : Number(maidBedrooms),
    maid_bathrooms: maidBathrooms === "" ? null : Number(maidBathrooms),
    floors: floors === "" ? null : Number(floors),
    electricity_va: electricityVa === "" ? null : Number(electricityVa),
    certificate: certificate === "" ? null : certificate,
  });

  const parsedUserPrice = userPrice === "" ? NaN : Number(userPrice);
  const isOutOfBounds =
    prediction !== null &&
    Number.isFinite(parsedUserPrice) &&
    (parsedUserPrice < prediction.price_range_rp.low_rp ||
      parsedUserPrice > prediction.price_range_rp.high_rp);

  async function handlePredict() {
    setError(null);
    setIsPredicting(true);

    const res = await predictHouseAction(buildPayload());
    setIsPredicting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setPrediction(res.data);
    setUserPrice(String(res.data.estimated_price_rp));
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!prediction || !Number.isFinite(parsedUserPrice) || isOutOfBounds) {
      return;
    }

    if (!title.trim()) {
      setError("Judul iklan wajib diisi.");
      return;
    }

    setError(null);
    setIsPosting(true);

    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("city", city.trim());
    fd.append("district", district.trim());
    fd.append("land_size_m2", landSize);
    fd.append("building_size_m2", buildingSize);
    fd.append("bedrooms", bedrooms);
    fd.append("bathrooms", bathrooms);
    fd.append("maid_bedrooms", maidBedrooms);
    fd.append("maid_bathrooms", maidBathrooms);
    fd.append("floors", floors);
    fd.append("electricity_va", electricityVa);
    fd.append("certificate", certificate);
    fd.append("userPrice", String(parsedUserPrice));

    for (const file of selectedFiles) {
      fd.append("images", file);
    }

    const res = await createHousePostAction(fd);

    if (res && !res.ok) {
      setError(res.error);
      setIsPosting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10";

  return (
    <form onSubmit={handlePost} className="space-y-6">
      {/* SECTION 1: FOTO PROPERTI */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-xs font-extrabold text-blue-700">
              1
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Foto Properti
              </h2>
              <p className="text-xs text-slate-500">
                Upload hingga 5 foto (JPG, PNG, WEBP, maks. 5 MB/foto)
              </p>
            </div>
          </div>

          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {selectedFiles.length} / 5 foto
          </span>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/30 p-6 text-center transition-all hover:border-blue-400 hover:bg-blue-50/70">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-blue-600 shadow-sm border border-blue-100">
            + Pilih Foto Rumah
          </span>
          <span className="mt-2 text-xs text-slate-500">
            Klik untuk memilih beberapa foto sekaligus
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileChange}
            disabled={selectedFiles.length >= 5}
            className="hidden"
          />
        </label>

        {previewUrls.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {previewUrls.map((url, idx) => (
              <div
                key={url}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm"
              >
                <img
                  src={url}
                  alt={`Preview ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  aria-label="Hapus foto"
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-xs font-bold text-white transition-colors hover:bg-rose-600"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: JUDUL IKLAN */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-xs font-extrabold text-sky-700">
            2
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Judul Iklan</h2>
            <p className="text-xs text-slate-500">
              Buat judul singkat yang menarik perhatian calon pembeli
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="title"
              className="text-sm font-semibold text-slate-700"
            >
              Judul Properti *
            </label>
            <span className="text-xs text-slate-400">{title.length}/120</span>
          </div>
          <input
            id="title"
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Contoh: Rumah Minimalis 2 Lantai Siap Huni Dekat Stasiun Bekasi"
            className={inputClass}
            required
          />
        </div>
      </div>

      {/* SECTION 3: LOKASI */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-extrabold text-indigo-700">
            3
          </span>
          <h2 className="text-base font-bold text-slate-900">
            Lokasi Properti
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kota / Kabupaten *
            </label>
            {options.cities.length > 0 ? (
              <select
                value={city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setCity(nextCity);
                  setDistrict(options.districts_by_city[nextCity]?.[0] ?? "");
                  resetPrediction();
                }}
                className={inputClass}
                required
              >
                {options.cities.map((c) => (
                  <option key={c} value={c} className="bg-white text-slate-900">
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  resetPrediction();
                }}
                placeholder="Contoh: Bekasi"
                className={inputClass}
                required
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kecamatan *
            </label>
            {availableDistricts.length > 0 ? (
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  resetPrediction();
                }}
                className={inputClass}
                required
              >
                {availableDistricts.map((d) => (
                  <option key={d} value={d} className="bg-white text-slate-900">
                    {d.toUpperCase()}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  resetPrediction();
                }}
                placeholder="Contoh: Bekasi Timur"
                className={inputClass}
                required
              />
            )}
          </div>
        </div>
      </div>

      {/* SECTION 4: SPESIFIKASI UTAMA (WAJIB) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-xs font-extrabold text-emerald-700">
            4
          </span>
          <h2 className="text-base font-bold text-slate-900">
            Spesifikasi Utama
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Luas Tanah (m²) *
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              step="any"
              value={landSize}
              onChange={(e) => {
                setLandSize(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Luas Bangunan (m²) *
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              step="any"
              value={buildingSize}
              onChange={(e) => {
                setBuildingSize(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kamar Tidur *
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={bedrooms}
              onChange={(e) => {
                setBedrooms(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kamar Mandi *
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={bathrooms}
              onChange={(e) => {
                setBathrooms(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
              required
            />
          </div>
        </div>
      </div>

      {/* SECTION 5: SPESIFIKASI TAMBAHAN (OPSIONAL) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-xs font-extrabold text-violet-700">
            5
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Detail Tambahan{" "}
              <span className="ml-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-600">
                Opsional
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Boleh dikosongkan jika tidak diketahui, model akan otomatis
              mengestimasinya.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Jumlah Lantai
            </label>
            <input
              type="number"
              min={1}
              max={10}
              step="0.5"
              placeholder="Contoh: 2"
              value={floors}
              onChange={(e) => {
                setFloors(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Daya Listrik (VA)
            </label>
            <input
              type="number"
              min={450}
              max={100000}
              placeholder="Contoh: 2200"
              value={electricityVa}
              onChange={(e) => {
                setElectricityVa(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Sertifikat
            </label>
            {options.certificates.length > 0 ? (
              <select
                value={certificate}
                onChange={(e) => {
                  setCertificate(e.target.value);
                  resetPrediction();
                }}
                className={inputClass}
              >
                <option value="" className="bg-white text-slate-900">
                  -- Pilih Sertifikat --
                </option>
                {options.certificates.map((cert) => (
                  <option
                    key={cert}
                    value={cert}
                    className="bg-white text-slate-900"
                  >
                    {cert.toUpperCase()}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Contoh: SHM / HGB"
                value={certificate}
                onChange={(e) => {
                  setCertificate(e.target.value);
                  resetPrediction();
                }}
                className={inputClass}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kamar Tidur ART
            </label>
            <input
              type="number"
              min={0}
              max={10}
              placeholder="0"
              value={maidBedrooms}
              onChange={(e) => {
                setMaidBedrooms(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">
              Kamar Mandi ART
            </label>
            <input
              type="number"
              min={0}
              max={10}
              placeholder="0"
              value={maidBathrooms}
              onChange={(e) => {
                setMaidBathrooms(e.target.value);
                resetPrediction();
              }}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* TOMBOL PREDIKSI */}
      <button
        type="button"
        onClick={handlePredict}
        disabled={isPredicting}
        className="w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:opacity-95 disabled:opacity-50"
      >
        {isPredicting
          ? "Menghitung Estimasi Harga AI..."
          : "✨ Prediksi Harga Sekarang"}
      </button>

      {/* SECTION 6: HASIL PREDIKSI & INPUT HARGA JUAL */}
      {prediction && (
        <div className="rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50/80 to-emerald-50/70 p-6 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Estimasi Harga Wajar AI
              </p>
              <p className="mt-1 text-3xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                {formatRp(prediction.estimated_price_rp)}
              </p>
              <p className="text-xs font-medium text-slate-600 mt-1">
                {formatRp(prediction.price_per_m2_rp)} / m² bangunan
              </p>
            </div>

            <span
              className={`rounded-full border px-3.5 py-1 text-xs font-bold shadow-sm ${getSegmentBadgeStyle(
                prediction.market_segment
              )}`}
            >
              Segmen: {prediction.market_segment}
            </span>
          </div>

          <div className="space-y-2 pt-4 border-t border-blue-200/70">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-800">
                Harga Jual Anda (Rp) *
              </label>
              {parsedUserPrice !== prediction.estimated_price_rp && (
                <button
                  type="button"
                  onClick={() =>
                    setUserPrice(String(prediction.estimated_price_rp))
                  }
                  className="text-xs font-semibold text-blue-600 hover:text-indigo-600 hover:underline"
                >
                  Reset ke saran AI
                </button>
              )}
            </div>

            <input
              type="number"
              value={userPrice}
              onChange={(e) => setUserPrice(e.target.value)}
              className={`w-full rounded-xl border px-4 py-3 text-base font-bold bg-white shadow-sm transition-all focus:outline-none focus:ring-4 ${
                isOutOfBounds
                  ? "border-rose-400 text-rose-600 focus:border-rose-500 focus:ring-rose-500/10"
                  : "border-slate-200 text-slate-900 focus:border-blue-500 focus:ring-blue-500/10"
              }`}
              required
            />

            {Number.isFinite(parsedUserPrice) && parsedUserPrice > 0 && (
              <p className="text-xs text-slate-600">
                Terbaca:{" "}
                <strong className="text-slate-900">
                  {formatRp(parsedUserPrice)}
                </strong>
              </p>
            )}

            <div className="rounded-xl bg-white/80 px-3.5 py-2 text-xs text-slate-600 border border-blue-100">
              Rentang harga yang diizinkan model:{" "}
              <strong className="text-emerald-700">
                {formatRp(prediction.price_range_rp.low_rp)}
              </strong>{" "}
              –{" "}
              <strong className="text-indigo-700">
                {formatRp(prediction.price_range_rp.high_rp)}
              </strong>
            </div>
          </div>

          {isOutOfBounds && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-600">
              Harga yang Anda masukkan melewati batas wajar prediksi model.
              Sesuaikan harga ke dalam rentang di atas agar iklan dapat diposting.
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={isPosting || isOutOfBounds || userPrice === ""}
              className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
            >
              {isPosting ? "Menyimpan Iklan..." : "Posting Iklan Rumah"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-600">
          {error}
        </div>
      )}
    </form>
  );
}