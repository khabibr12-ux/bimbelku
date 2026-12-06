import { notFound } from "next/navigation";
import { ParentPage } from "@/views/ParentPage";
import type { ParentSection } from "@/controllers/parentPortalController";

const sections: ParentSection[] = [
  "anak", "jadwal", "absensi", "akademik", "pembayaran",
  "laporan", "pengumuman", "profil", "kontak",
];

function isParentSection(section: string): section is ParentSection {
  return sections.some(value => value === section);
}

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isParentSection(section)) notFound();
  return <ParentPage section={section} />;
}
