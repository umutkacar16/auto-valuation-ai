import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Auto Valuation AI · İkinci El Araç Fiyat Analizi",
  description:
    "Seçilen araç için sahibinden.com ve arabam.com arama sonuçlarından doğrulanmış fiyat gözlemleri çıkarıp piyasa aralığını hesaplayan uygulama. Sonuçlar bilgi amaçlıdır.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
