import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import { MainNav } from "@/components/main-nav";
import { Toaster } from "@/components/ui/sonner";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Social Radar CRM",
  description: "Gestiona y organiza tus contactos y cuentas desde un solo lugar.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Render every route per request: without this, `/` and `/iniciativa` are
  // prerendered at build time and the dropdown freezes with the initiatives
  // that existed during the deploy's build.
  await connection();

  // Feeds the "Iniciativas" dropdown in the nav. A failed query leaves the
  // dropdown with only the "create" option instead of breaking every page.
  const { data: initiatives } = await createServerSupabaseClient()
    .from("initiatives")
    .select("id, slug, name, description")
    .order("created_at", { ascending: false });

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <MainNav initiatives={initiatives ?? []} />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
