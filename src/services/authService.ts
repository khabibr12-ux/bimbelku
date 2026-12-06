import type { Role } from "@prisma/client";

export function roleToPath(role: Role) {
  const paths: Record<Role, string> = {
    SUPER_ADMIN: "/super-admin",
    ADMIN: "/admin",
    TUTOR: "/tentor",
    STUDENT: "/murid",
    PARENT: "/orang-tua",
  };
  return paths[role];
}
