import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata = {
  title: "MeuRadar",
  description: "Afiliados Shopee • Vendas & Radar",
  appleWebApp: {
    capable: true,
    title: "MeuRadar",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="bg-[#09090b] text-zinc-100 antialiased">{children}</body>
    </html>
  );
}