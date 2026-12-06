import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getSession } from "@/app/lib/session";
import { logoutAction } from "@/app/auth/actions";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AmbaHouse — Prediksi & Listing Properti AI",
  description: "Platform jual beli dan estimasi harga rumah Jabodetabek berbasis AI",
};

async function NavAuthMenu() {
  const session = await getSession();

  if (!session) {
    return (
      <Link
        href="/auth/login"
        className="rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
      >
        Login
      </Link>
    );
  }

  return (
    <>
      <Link
        href="/dashboard"
        className="text-slate-600 hover:text-blue-600 transition-colors px-2 py-1"
      >
        Dashboard
      </Link>
      <Link
        href="/dashboard/new-listing"
        className="hidden sm:inline-flex items-center rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
      >
        + Jual Rumah
      </Link>
      <form action={logoutAction}>
        <button
          type="submit"
          className="rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors"
        >
          Keluar
        </button>
      </form>
    </>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
        <nav className="sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex justify-between items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 font-extrabold text-xl tracking-tight"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-sm shadow-sm">
                AH
              </span>
              <span>
                Amba
                <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                  House
                </span>
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-5 text-sm font-medium">
              <Link
                href="/"
                className="text-slate-600 hover:text-blue-600 transition-colors px-2 py-1"
              >
                Eksplor Rumah
              </Link>
              <Link
                href="/prediksi"
                className="text-slate-600 hover:text-indigo-600 transition-colors px-2 py-1"
              >
                Cek Harga AI
              </Link>

              <Suspense
                fallback={
                  <div className="h-8 w-20 animate-pulse rounded-full bg-slate-100" />
                }
              >
                <NavAuthMenu />
              </Suspense>
            </div>
          </div>
        </nav>

        <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </body>
    </html>
  );
}