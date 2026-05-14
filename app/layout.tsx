/**
 * Root layout: fonts, metadata (SEO), and providers (Query, Auth, Theme, Toaster).
 * Wraps all pages; force-dynamic so useSearchParams and server session work correctly.
 */
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { KeyboardShortcutsProvider } from "@/components/providers/KeyboardShortcutsProvider";
import { Poppins } from "next/font/google";
import localFont from "next/font/local";
import React from "react";
import { AuthProvider } from "@/contexts";
import { QueryProvider } from "@/lib/react-query";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { SuppressApiErrorOverlay } from "@/components/shared/SuppressApiErrorOverlay";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  weight: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
});

/** Force dynamic rendering for all routes so useSearchParams etc. work without Suspense and pages render instantly. */
export const dynamic = "force-dynamic";

export const metadata = {
  viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
  title: {
    default: "GKV Inventory — Warehouse & Stock Inventory Management System",
    template: "%s | GKV Inventory — Warehouse & Stock Inventory Management System",
  },
  description:
    "GKV Inventory is a warehouse and stock inventory management system. Manage products, categories, suppliers, orders, invoices, and warehouses with role-based access and analytics.",
  authors: [
    {
      name: "Arnob Mahmud",
      url: "https://www.arnobmahmud.com",
      email: "contact@arnobmahmud.com",
    },
  ],
  creator: "Arnob Mahmud",
  publisher: "Arnob Mahmud",
  applicationName: "GKV Inventory",
  keywords: [
    "stock inventory",
    "inventory management",
    "warehouse management",
    "stock management system",
    "Next.js",
    "React",
    "Prisma",
    "product catalog",
    "orders",
    "invoices",
    "suppliers",
    "categories",
    "JWT authentication",
    "responsive web app",
    "business dashboard",
    "Arnob Mahmud",
  ],
  icons: {
    icon: "/gkv-logo.png",
    apple: "/gkv-logo.png",
    other: [{ rel: "icon", url: "/gkv-logo.png" }],
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://stockly-inventory.vercel.app",
  ),
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "GKV Inventory — Warehouse & Stock Inventory Management System",
    description:
      "Efficiently manage products, orders, invoices, and warehouses with GKV Inventory.",
    url: "https://stockly-inventory.vercel.app",
    siteName: "GKV Inventory",
    images: [
      {
        url: "/gkv-logo.png",
        width: 128,
        height: 128,
        alt: "GKV Inventory",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GKV Inventory — Warehouse & Stock Inventory Management System",
    description:
      "Efficiently manage products, orders, invoices, and warehouses with GKV Inventory.",
    images: ["/gkv-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      style={{ overscrollBehavior: "none" }}
      data-scroll-behavior="smooth"
    >
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} antialiased`}
        suppressHydrationWarning
        style={{ overscrollBehavior: "none" }}
      >
        <ErrorBoundary>
          <QueryProvider>
            <AuthProvider>
              <SuppressApiErrorOverlay />
              <ThemeProvider
                attribute="class"
                defaultTheme="dark"
                forcedTheme="dark"
                disableTransitionOnChange
              >
                <TooltipProvider delayDuration={200}>
                  <KeyboardShortcutsProvider>
                    {children}
                  </KeyboardShortcutsProvider>
                </TooltipProvider>
              </ThemeProvider>
              <Toaster />
            </AuthProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
