import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { roleToPath } from "@/services/authService";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  redirect(roleToPath(user.role));
}
