import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import { LocaleProvider } from "@/components/locale-provider";

export const metadata: Metadata = {
  title: "Auezov KazSMM",
  description: "Create once. AI adapts. Publish everywhere.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="kk">
      <body><LocaleProvider>{children}</LocaleProvider></body>
    </html>
  );
}

