import { NextRequest, NextResponse } from "next/server";
import { registrationController } from "@/controllers/registrationController";

export async function POST(request: NextRequest) {
  try {
    const result = await registrationController.register(await request.json());
    const { sessionToken, ...registration } = result;
    const response = NextResponse.json(registration, { status: 201 });
    response.cookies.set("bimbel_session", sessionToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 12 * 60 * 60,
      path: "/",
    });
    return response;
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number"
      ? error.status
      : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Pendaftaran murid gagal." },
      { status },
    );
  }
}
