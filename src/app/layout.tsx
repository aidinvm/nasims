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
  title: "Nasim’s — Calgary’s Family-Run High-Protein Saturday Food Drop",
  description:
    "Shareable high-protein boxes feeding 2–4 packed with 102g–112g of clean protein (from $10.50/person). Halal Alberta beef & chicken available. 48-hour pre-order window (Wed 12 PM – Fri 12 PM MST; VIPs Wed 11 AM). Saturday pickup (12:30–2:30 PM & 4:30–6:30 PM) or Calgary delivery.",
  keywords: [
    "Nasim's",
    "Calgary food drop",
    "high protein meals Calgary",
    "Halal high protein Calgary",
    "Charred Beef Saffron Chicken Bowl",
    "Crispy Square Pan Pizza Calgary",
    "Baked Rigatoni Calgary",
    "Calgary family catering",
  ],
  openGraph: {
    title: "Nasim’s — Calgary’s Family-Run High-Protein Saturday Food Drop",
    description:
      "Shareable boxes feeding 2–4 from $10.50/person. Halal available. 48-hour pre-order window (Wed 12 PM – Fri 12 PM MST; VIPs Wed 11 AM). Pick up Saturday (12:30–2:30 PM or 4:30–6:30 PM) or Calgary delivery.",
    url: "https://nasims.ca",
    siteName: "Nasim’s",
    images: [
      {
        url: "/images/hero-real-scale.jpg",
        width: 1200,
        height: 675,
        alt: "Nasim's Calgary family-crafted high-protein Saturday boxes",
      },
    ],
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nasim’s — Calgary’s Family-Run High-Protein Saturday Food Drop",
    description:
      "Shareable boxes feeding 2–4 from $10.50/person. Halal available. 48-hour pre-order window (Wed 12 PM – Fri 12 PM MST). Saturday pickup or Calgary delivery.",
    images: ["/images/hero-real-scale.jpg"],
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
