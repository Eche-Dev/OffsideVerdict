import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OffsideVerdict — VAR + Árbitro IA (Reglas IFAB)",
  description:
    "Análisis arbitral de jugadas de fútbol frame a frame asistido por IA y respaldado por las Reglas de Juego oficiales vigentes de la IFAB.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-[#070b12] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
