import { NextRequest, NextResponse } from "next/server";
import { tutorSubstitutionController } from "@/controllers/tutorSubstitutionController";
import { requireUser } from "@/lib/session";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const scheduleId = request.nextUrl.searchParams.get("scheduleId");
    if (scheduleId) {
      const candidates = await tutorSubstitutionController.candidates(user, scheduleId);
      return NextResponse.json({ candidates });
    }
    return NextResponse.json(await tutorSubstitutionController.list(user));
  } catch (error) {
    return failure(error, "Gagal membaca permintaan tentor pengganti.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const substitution = await tutorSubstitutionController.request(user, await request.json());
    return NextResponse.json({ substitution }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat permintaan tentor pengganti.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const substitution = await tutorSubstitutionController.decide(user, await request.json());
    return NextResponse.json({ substitution });
  } catch (error) {
    return failure(error, "Gagal memproses permintaan tentor pengganti.");
  }
}
