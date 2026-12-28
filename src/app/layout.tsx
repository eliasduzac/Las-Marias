import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Las María's - Sabores sin Gluten",
  description:
    "PWA de Club Las María's, menú digital 100% Sin TACC y sistema de fidelidad con tarjetas evolutivas.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Las María's",
  },
};

export const viewport: Viewport = {
  themeColor: "#E35D20",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased selection:bg-[#e35d20]/20 selection:text-[#1b3317]">
        {children}
      </body>
    </html>
  );
}