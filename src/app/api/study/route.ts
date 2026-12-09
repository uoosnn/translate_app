import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getStudyDashboardData } from "@/lib/card-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getStudyDashboardData();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[GET /api/study]", err);
    return NextResponse.json(
      {
        error: getErrorMessage(err, "학습 데이터를 불러오지 못했습니다."),
      },
      { status: 500 }
    );
  }
}
