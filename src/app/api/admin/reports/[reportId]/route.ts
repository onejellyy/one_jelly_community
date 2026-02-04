import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, reports, posts } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const runtime = "edge";

interface RouteParams {
  params: Promise<{ reportId: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);
    const { reportId: reportIdParam } = await params;
    const reportId = parseInt(reportIdParam, 10);

    if (isNaN(reportId)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const user = await getCurrentUser(db);
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
    }

    const { action, postId } = await request.json() as { action: string; postId?: number };

    if (!["resolve", "dismiss", "hide"].includes(action)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    // 신고 상태 업데이트
    const newStatus = action === "dismiss" ? "dismissed" : "resolved";
    await db.update(reports).set({ status: newStatus }).where(eq(reports.id, reportId));

    // 게시글 숨김 처리
    if (action === "hide" && postId) {
      await db.update(posts).set({ hiddenByReports: true }).where(eq(posts.id, postId));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update report error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
