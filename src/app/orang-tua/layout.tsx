import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

const items = [
  { href: "/orang-tua", label: "Dashboard", group: "PORTAL ORANG TUA" },
  { href: "/orang-tua/anak", label: "Data Anak", group: "PEMANTAUAN" },
  { href: "/orang-tua/jadwal", label: "Jadwal kelas", group: "PEMANTAUAN" },
  { href: "/orang-tua/absensi", label: "Absensi", group: "PEMANTAUAN" },
  { href: "/orang-tua/akademik", label: "Perkembangan Akademik", group: "PEMANTAUAN" },
  { href: "/orang-tua/pembayaran", label: "Tagihan & pembayaran", group: "ADMINISTRASI" },
  { href: "/orang-tua/laporan", label: "Laporan Anak", group: "ADMINISTRASI" },
  { href: "/orang-tua/pengumuman", label: "Pengumuman & Notifikasi", group: "INFORMASI" },
  { href: "/orang-tua/profil", label: "Profil Orang Tua", group: "INFORMASI" },
  { href: "/orang-tua/kontak", label: "Kontak Bimbel", group: "INFORMASI" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "PARENT") redirect("/");
  if (!user.familyId) notFound();
  return <AppShell role="Orang Tua/Wali" username={user.username} items={items}>{children}</AppShell>;
}
