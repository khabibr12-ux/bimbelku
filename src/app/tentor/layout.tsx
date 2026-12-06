import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

const items = [
  { href: "/tentor", label: "Dashboard", group: "MENU UTAMA" },
  { href: "/tentor/jadwal", label: "Jadwal kelas", group: "MENU UTAMA" },
  { href: "/tentor/absensi", label: "Absensi", group: "MENU UTAMA" },
  { href: "/tentor/nilai", label: "Tryout & laporan", group: "MENU UTAMA" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "TUTOR") redirect("/");
  return <AppShell role="Tentor" username={user.username} items={items}>{children}</AppShell>;
}
