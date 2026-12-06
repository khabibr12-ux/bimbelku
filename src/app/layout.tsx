import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bimbelku Management System",
  description: "Sistem manajemen bimbingan belajar",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
