import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "Agente de Indicadores · PIMS UNSA",
  description:
    "Agente de IA que mide los 20 indicadores del PIMS (ISO/IEC 27701:2025), explica sus causas y prepara la revisión por la dirección. Grupo 8 · Auditoría de Sistemas · UNSA.",
};

// Aplica el tema guardado antes de pintar, para que no parpadee
const themeScript = `try{if(localStorage.getItem("tema")==="oscuro")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="h-full bg-canvas text-ink font-sans">{children}</body>
    </html>
  );
}
