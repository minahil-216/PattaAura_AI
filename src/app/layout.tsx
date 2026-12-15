import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const notoNastaliqUrdu = Noto_Nastaliq_Urdu({
  subsets: ["arabic", "latin"],
  variable: "--font-urdu",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PattaAura AI",
  description:
    "Upload a plant or leaf photo to detect diseases, get treatment advice in English and Urdu, and improve plant health.",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf5eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${fraunces.variable} ${inter.variable} ${notoNastaliqUrdu.variable}`}
    >
      <body className="min-h-screen overflow-x-hidden bg-gradient-to-b from-[#fffaf2] via-[#faf5eb] to-[#f1f7ee] font-sans text-[#213328] antialiased">
        {children}
      </body>
    </html>
  );
}
