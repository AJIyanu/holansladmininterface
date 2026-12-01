import type { Metadata } from "next";
import { Barlow, Inter, Lato } from "next/font/google";
import { AdminTelemetry } from "@/components/admin-telemetry";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const barlow = Barlow({
  variable: "--font-barlow",
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const lato = Lato({
  variable: "--font-lato",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Holansl - Admin",
  description: "Admin interface for Holansl ERP system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${barlow.variable} ${lato.variable} antialiased`}
      >
        <Toaster richColors position="top-center" duration={3000} />
        {children}
        <AdminTelemetry />
      </body>
    </html>
  );
}
