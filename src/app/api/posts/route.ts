import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, posts, boards } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const runtime = "edge";

export async function POST(request: NextRequest) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);

    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const { boardSlug, title, content, prefix } = await request.json() as { boardSlug: string; title: string; content: string; prefix?: string };

    if (!boardSlug || !title || !content) {
      return NextResponse.json({ error: "필수 항목을 입력해주세요." }, { status: 400 });
    }

    const board = await db.query.boards.findFirst({
      where: eq(boards.slug, boardSlug),
    });

    if (!board) {
      return NextResponse.json({ error: "존재하지 않는 게시판입니다." }, { status: 404 });
    }

    const [newPost] = await db
      .insert(posts)
      .values({
        boardId: board.id,
        authorId: user.id,
        title,
        content,
        prefix: prefix || null,
      })
      .returning();

    return NextResponse.json({ success: true, postId: newPost.id });
  } catch (error) {
    console.error("Create post error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
