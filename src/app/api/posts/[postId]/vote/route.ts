import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, posts, postVotes } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq, and, sql } from "drizzle-orm";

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

    const { value } = await request.json() as { value: number };

    if (value !== 1 && value !== -1) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    // 이미 투표했는지 확인
    const existingVote = await db.query.postVotes.findFirst({
      where: and(eq(postVotes.userId, user.id), eq(postVotes.postId, postId)),
    });

    if (existingVote) {
      return NextResponse.json({ error: "이미 투표하셨습니다." }, { status: 400 });
    }

    // 투표 기록 추가
    await db.insert(postVotes).values({
      userId: user.id,
      postId,
      value,
    });

    // 게시글의 추천/비추천 수 업데이트
    if (value === 1) {
      await db
        .update(posts)
        .set({ upvotes: sql`${posts.upvotes} + 1` })
        .where(eq(posts.id, postId));
    } else {
      await db
        .update(posts)
        .set({ downvotes: sql`${posts.downvotes} + 1` })
        .where(eq(posts.id, postId));
    }

    // 업데이트된 게시글 정보 가져오기
    const updatedPost = await db.query.posts.findFirst({
      where: eq(posts.id, postId),
    });

    return NextResponse.json({
      success: true,
      upvotes: updatedPost?.upvotes || 0,
      downvotes: updatedPost?.downvotes || 0,
    });
  } catch (error) {
    console.error("Vote error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
