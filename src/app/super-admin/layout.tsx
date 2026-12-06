import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

const items = [
  { href: "/super-admin", label: "Dashboard", group: "MENU UTAMA" },
  { href: "/super-admin/murid", label: "Daftar peserta", group: "MENU UTAMA" },
  { href: "/super-admin/pembayaran", label: "Tagihan & pembayaran", group: "MENU UTAMA" },
  { href: "/super-admin/jadwal", label: "Jadwal kelas", group: "MENU UTAMA" },
  { href: "/super-admin/absensi", label: "Absensi", group: "MENU UTAMA" },
  { href: "/super-admin/tentor", label: "Tentor & honor", group: "MANAJEMEN" },
  { href: "/super-admin/keuangan", label: "Keuangan", group: "MANAJEMEN" },
  { href: "/super-admin/laporan", label: "Tryout & laporan", group: "MANAJEMEN" },
  { href: "/super-admin/pengaturan", label: "Pengaturan", group: "PREFERENSI" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/");
  return <AppShell role="Super Admin" username={user.username} items={items}>{children}</AppShell>;
}
