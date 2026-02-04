import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, comments } from "@/lib/db";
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

    const { content, parentId } = await request.json() as { content: string; parentId?: number };

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "댓글 내용을 입력해주세요." }, { status: 400 });
    }

    const [newComment] = await db
      .insert(comments)
      .values({
        postId,
        authorId: user.id,
        content: content.trim(),
        parentId: parentId || null,
      })
      .returning();

    return NextResponse.json({ success: true, commentId: newComment.id });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
