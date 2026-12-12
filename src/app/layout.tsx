import type { Metadata, Viewport } from "next";
import { Fraunces, Work_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-fraunces",
  display: "swap",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-work-sans",
  display: "swap",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nasims.ca"),
  title: "Nasim’s — Live-Fire Protein. Hearth-Baked Craft. | Calgary Weekend Drop",
  description:
    "Generous 2-person shareable boxes engineered for 95g–115g of clean protein. Pre-order Thursday at noon MST. Pick up hot Saturday evening in Calgary.",
  keywords: [
    "Nasim's",
    "Calgary food drop",
    "high protein meal boxes Calgary",
    "AAA Alberta sirloin",
    "sourdough square pie Calgary",
    "Persian kabab protein bowl",
    "weekend food drop Calgary",
  ],
  openGraph: {
    title: "Nasim’s — Live-Fire Protein. Hearth-Baked Craft.",
    description:
      "Calgary's weekly limited-batch high-protein drop. 95g–115g clean protein per shareable box. Pre-order Thursday 12:00 PM MST.",
    url: "https://nasims.ca",
    siteName: "Nasim’s",
    images: [
      {
        url: "/images/hero-feast.jpg",
        width: 1200,
        height: 675,
        alt: "Nasim's Live-Fire Protein & Hearth-Baked Craft Feast",
      },
    ],
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nasim’s — Live-Fire Protein. Hearth-Baked Craft.",
    description:
      "Calgary weekend drop. 95g–115g clean protein shareable boxes. Thursday Noon Drop → Saturday Handoff.",
    images: ["/images/hero-feast.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#3D4A3A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${workSans.variable} ${spaceMono.variable}`}
    >
      <body className="min-h-screen bg-[#3D4A3A] text-[#F5EFE6] antialiased selection:bg-[#C9963B] selection:text-[#242220]">
        {children}
      </body>
    </html>
  );
}
