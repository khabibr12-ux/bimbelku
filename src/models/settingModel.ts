import { prisma } from "@/lib/prisma";

export const settingModel = {
  get() {
    return prisma.setting.findUnique({ where: { id: "default" } });
  },
};
