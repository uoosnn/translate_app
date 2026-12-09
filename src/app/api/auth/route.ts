import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookie,
  isAuthenticated,
  isPinEnabled,
  setAuthCookie,
  verifyPin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      pinEnabled: isPinEnabled(),
      authenticated: await isAuthenticated(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { pin?: string };
  if (!verifyPin(body.pin || "")) {
    return NextResponse.json(
      { ok: false, error: "PIN이 일치하지 않습니다." },
      { status: 401 }
    );
  }
  await setAuthCookie();
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await clearAuthCookie();
  return NextResponse.json({ ok: true });
}
