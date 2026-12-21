import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "@/styles/globals.css";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "TokenPilot by Meterline — AI API Cost Intelligence & Optimizer",
    template: "%s | TokenPilot by Meterline",
  },
  description:
    "Understand your LLM API expenses, compare verified model pricing across six providers, and uncover deterministic monthly and annual savings — with no account required.",
  openGraph: {
    type: "website",
    siteName: "TokenPilot by Meterline",
    title: "TokenPilot — AI API Cost Intelligence & Optimizer",
    description:
      "Deterministic LLM cost optimization across model tiering, prompt caching, batching, routing, and committed capacity.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenPilot — AI API Cost Intelligence & Optimizer",
    description:
      "Analyze your LLM API spend with verified provider pricing and zero black-box math.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased bg-canvas text-ink flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#041215]"
        >
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
