import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  // ... resto do seu metadata
  icons: {
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "MeuRadar",
    statusBarStyle: "default",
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