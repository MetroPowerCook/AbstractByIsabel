import type { Metadata } from "next";
import { Instrument_Serif, Inter } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: `${site.brand} — Original paintings & fine art prints`, template: `%s — ${site.brand}` },
  description: `Original abstract paintings and signed fine art prints by ${site.artistName}.`,
  openGraph: { siteName: site.brand, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
