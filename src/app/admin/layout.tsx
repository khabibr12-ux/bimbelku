import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

const items = [
  { href: "/admin", label: "Dashboard", group: "MENU UTAMA" },
  { href: "/admin/murid", label: "Daftar peserta", group: "MENU UTAMA" },
  { href: "/admin/pembayaran", label: "Tagihan & pembayaran", group: "MENU UTAMA" },
  { href: "/admin/jadwal", label: "Jadwal kelas", group: "MENU UTAMA" },
  { href: "/admin/absensi", label: "Absensi", group: "MENU UTAMA" },
  { href: "/admin/tentor", label: "Tentor & honor", group: "MANAJEMEN" },
  { href: "/admin/keuangan", label: "Keuangan", group: "MANAJEMEN" },
  { href: "/admin/akademik", label: "Tryout & laporan", group: "MANAJEMEN" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return <AppShell role="Admin" username={user.username} items={items}>{children}</AppShell>;
}
