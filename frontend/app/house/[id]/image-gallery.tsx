"use client";

import { useState } from "react";

export default function ImageGallery({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!images || images.length === 0) {
    return (
      <div className="flex h-72 sm:h-96 w-full flex-col items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-blue-50/60 to-indigo-50/60 text-slate-400">
        <span className="text-5xl">🏠</span>
        <p className="mt-2 text-sm font-medium text-slate-500">
          Penjual belum mengunggah foto properti
        </p>
      </div>
    );
  }

  const currentImage = images[activeIndex] ?? images[0];

  return (
    <div className="space-y-3">
      {/* Foto Utama */}
      <div className="relative h-72 sm:h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <img
          src={currentImage}
          alt={`${title} - Foto ${activeIndex + 1}`}
          className="h-full w-full object-cover transition-all duration-300"
        />
        <div className="absolute bottom-3 right-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {activeIndex + 1} / {images.length}
        </div>
      </div>

      {/* Daftar Thumbnail */}
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2.5">
          {images.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative aspect-video overflow-hidden rounded-xl border-2 transition-all ${
                idx === activeIndex
                  ? "border-blue-600 ring-2 ring-blue-600/20"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <img
                src={src}
                alt={`Thumbnail ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}