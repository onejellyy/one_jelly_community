import Link from "next/link";
import { notFound } from "next/navigation";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, posts, users, boards, categories, comments, postVotes } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatNumber } from "@/lib/utils";
import { desc, eq, and, isNull, sql } from "drizzle-orm";
import { Eye, ThumbsUp, ThumbsDown, Flag, Edit, Trash2, MessageSquare, ChevronLeft } from "lucide-react";
import { PostActions } from "@/components/post/PostActions";
import { CommentSection } from "@/components/comment/CommentSection";

export const runtime = "edge";

interface PageProps {
  params: Promise<{ postId: string }>;
}

async function getData(postId: number) {
  const { env } = getRequestContext();
  const db = getDb(env.DB);

  // 조회수 증가
  await db
    .update(posts)
    .set({ views: sql`${posts.views} + 1` })
    .where(eq(posts.id, postId));

  const post = await db
    .select({
      id: posts.id,
      title: posts.title,
      content: posts.content,
      prefix: posts.prefix,
      views: posts.views,
      upvotes: posts.upvotes,
      downvotes: posts.downvotes,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
      authorId: posts.authorId,
      authorNickname: users.nickname,
      boardId: posts.boardId,
      boardName: boards.name,
      boardSlug: boards.slug,
      categoryName: categories.name,
      isDeleted: posts.isDeleted,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(boards, eq(posts.boardId, boards.id))
    .leftJoin(categories, eq(boards.categoryId, categories.id))
    .where(eq(posts.id, postId))
    .limit(1);

  if (!post[0] || post[0].isDeleted) return null;

  const [allCategories, user] = await Promise.all([
    db.select().from(categories).orderBy(categories.sortOrder),
    getCurrentUser(db),
  ]);

  // 댓글 가져오기 (대댓글 포함)
  const allComments = await db
    .select({
      id: comments.id,
      content: comments.content,
      createdAt: comments.createdAt,
      parentId: comments.parentId,
      authorId: comments.authorId,
      authorNickname: users.nickname,
      isDeleted: comments.isDeleted,
    })
    .from(comments)
    .leftJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.postId, postId))
    .orderBy(comments.createdAt);

  // 댓글을 트리 구조로 변환
  const rootComments = allComments.filter((c) => !c.parentId);
  const replies = allComments.filter((c) => c.parentId);

  const commentsWithReplies = rootComments.map((comment) => ({
    ...comment,
    replies: replies.filter((r) => r.parentId === comment.id),
  }));

  // 사용자가 이 글에 투표했는지 확인
  let userVote = null;
  if (user) {
    const vote = await db.query.postVotes.findFirst({
      where: and(eq(postVotes.userId, user.id), eq(postVotes.postId, postId)),
    });
    userVote = vote?.value || null;
  }

  return {
    post: post[0],
    categories: allCategories,
    comments: commentsWithReplies,
    user,
    userVote,
  };
}

export default async function PostPage({ params }: PageProps) {
  const { postId: postIdParam } = await params;
  const postId = parseInt(postIdParam, 10);

  if (isNaN(postId)) {
    notFound();
  }

  const data = await getData(postId);

  if (!data) {
    notFound();
  }

  const { post, categories, comments, user, userVote } = data;

  return (
    <div className="min-h-screen">
      <Header
        user={user ? { id: user.id, nickname: user.nickname, role: user.role } : null}
        categories={categories}
      />

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* 브레드크럼 */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
          <Link href="/" className="hover:text-blue-600">
            홈
          </Link>
          <span>/</span>
          <span>{post.categoryName}</span>
          <span>/</span>
          <Link href={`/b/${post.boardSlug}`} className="hover:text-blue-600">
            {post.boardName}
          </Link>
        </div>

        {/* 글 본문 */}
        <Card className="mb-6">
          <CardHeader className="border-b">
            <div className="flex items-center gap-2 mb-2">
              {post.prefix && <Badge variant="outline">{post.prefix}</Badge>}
            </div>
            <CardTitle className="text-xl">{post.title}</CardTitle>
            <div className="flex items-center justify-between text-sm text-gray-500 mt-3">
              <div className="flex items-center gap-4">
                <span className="font-medium text-gray-700">{post.authorNickname}</span>
                <span>{formatDate(new Date(post.createdAt))}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  {formatNumber(post.views)}
                </span>
                <span className="flex items-center gap-1">
                  <ThumbsUp className="w-4 h-4" />
                  {post.upvotes}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="py-6">
            <div
              className="post-content prose prose-gray max-w-none"
              dangerouslySetInnerHTML={{ __html: post.content.replace(/\n/g, "<br />") }}
            />
          </CardContent>
        </Card>

        {/* 추천/비추천/신고 버튼 */}
        <PostActions
          postId={post.id}
          upvotes={post.upvotes}
          downvotes={post.downvotes}
          userVote={userVote}
          isAuthor={user?.id === post.authorId}
          isLoggedIn={!!user}
          boardSlug={post.boardSlug || ""}
        />

        {/* 댓글 섹션 */}
        <CommentSection
          postId={post.id}
          comments={comments}
          user={user ? { id: user.id, nickname: user.nickname } : null}
        />

        {/* 목록으로 */}
        <div className="mt-6">
          <Link href={`/b/${post.boardSlug}`}>
            <Button variant="outline">
              <ChevronLeft className="w-4 h-4 mr-1" />
              목록으로
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
