import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MediaHub — Central de conteúdo",
  description: "Planeje publicações e acompanhe o desempenho dos seus canais.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
