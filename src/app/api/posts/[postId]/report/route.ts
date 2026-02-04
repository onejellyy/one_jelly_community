import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, reports } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "edge";

interface RouteParams {
  params: Promise<{ postId: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);
    const { postId: postIdParam } = await params;
    const postId = parseInt(postIdParam, 10);

    if (isNaN(postId)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const { reason, memo } = await request.json() as { reason: string; memo?: string };

    if (!reason) {
      return NextResponse.json({ error: "신고 사유를 입력해주세요." }, { status: 400 });
    }

    await db.insert(reports).values({
      reporterId: user.id,
      postId,
      reason,
      memo: memo || null,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Report error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
