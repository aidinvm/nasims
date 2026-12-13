import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nasims.ca"),
  title: "Nasim’s — Calgary’s High-Protein Saturday Food Drop",
  description:
    "2-person shareable boxes packed with 95g–115g of clean live-fire protein. Strictly 60 boxes/week. Pre-order Thu 12 PM – Fri 12 PM MST. Pick up or delivered hot Saturday afternoon.",
  keywords: [
    "Nasim's",
    "Calgary food drop",
    "high protein meals Calgary",
    "AAA Alberta sirloin",
    "Persian kabab protein bowl",
    "Saturday food pickup Calgary",
  ],
  openGraph: {
    title: "Nasim’s — Calgary’s High-Protein Saturday Food Drop",
    description:
      "2-person shareable boxes packed with 95g–115g of clean protein. 24-hour weekly drop window (Thu Noon – Fri Noon). Hot Saturday afternoon pickup or delivery.",
    url: "https://nasims.ca",
    siteName: "Nasim’s",
    images: [
      {
        url: "/images/hero-feast.jpg",
        width: 1200,
        height: 675,
        alt: "Nasim's High-Protein Live-Fire Feast",
      },
    ],
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nasim’s — Calgary’s High-Protein Saturday Food Drop",
    description:
      "95g–115g clean protein shareable boxes. Strictly 60 boxes/week. Order Thu Noon – Fri Noon, enjoy hot Saturday afternoon.",
    images: ["/images/hero-feast.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#2B3529",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-[#2B3529] text-[#F6F1E9] antialiased">
        {children}
      </body>
    </html>
  );
}
