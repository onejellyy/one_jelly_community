import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, posts, boards, users } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const runtime = "edge";

interface RouteParams {
  params: Promise<{ postId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);
    const { postId: postIdParam } = await params;
    const postId = parseInt(postIdParam, 10);

    if (isNaN(postId)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const post = await db
      .select({
        id: posts.id,
        title: posts.title,
        content: posts.content,
        prefix: posts.prefix,
        boardSlug: boards.slug,
        boardName: boards.name,
        authorNickname: users.nickname,
      })
      .from(posts)
      .leftJoin(boards, eq(posts.boardId, boards.id))
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.id, postId))
      .limit(1);

    if (!post[0]) {
      return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json({ post: post[0] });
  } catch (error) {
    console.error("Get post error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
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

    const post = await db.query.posts.findFirst({
      where: eq(posts.id, postId),
    });

    if (!post) {
      return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });
    }

    if (post.authorId !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "수정 권한이 없습니다." }, { status: 403 });
    }

    const { title, content, prefix } = await request.json() as { title: string; content: string; prefix?: string };

    if (!title || !content) {
      return NextResponse.json({ error: "필수 항목을 입력해주세요." }, { status: 400 });
    }

    await db
      .update(posts)
      .set({
        title,
        content,
        prefix: prefix || null,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, postId));

    return NextResponse.json({ success: true, postId });
  } catch (error) {
    console.error("Update post error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const post = await db.query.posts.findFirst({
      where: eq(posts.id, postId),
    });

    if (!post) {
      return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });
    }

    if (post.authorId !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "삭제 권한이 없습니다." }, { status: 403 });
    }

    await db.update(posts).set({ isDeleted: true }).where(eq(posts.id, postId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete post error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
