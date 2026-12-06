import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

const items = [
  { href: "/murid", label: "Dashboard", group: "MENU UTAMA" },
  { href: "/murid/profil", label: "Profil", group: "MENU UTAMA" },
  { href: "/murid/tagihan", label: "Tagihan & pembayaran", group: "MENU UTAMA" },
  { href: "/murid/jadwal", label: "Jadwal kelas", group: "MENU UTAMA" },
  { href: "/murid/absensi", label: "Absensi", group: "PEMBELAJARAN" },
  { href: "/murid/nilai", label: "Tryout & laporan", group: "MENU UTAMA" },
  { href: "/murid/pengumuman", label: "Pengumuman Bimbel", group: "INFORMASI" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/");
  return <AppShell role="Murid" username={user.username} items={items}>{children}</AppShell>;
}
