import Link from "next/link";
import { notFound } from "next/navigation";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, boards, posts, users, categories } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getRelativeTime, formatNumber } from "@/lib/utils";
import { desc, eq, and, sql, asc } from "drizzle-orm";
import { Eye, ThumbsUp, MessageSquare, Pin, PenSquare } from "lucide-react";

export const runtime = "edge";

interface PageProps {
  params: Promise<{ boardSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}

async function getData(boardSlug: string, page: number) {
  const { env } = getRequestContext();
  const db = getDb(env.DB);

  const board = await db.query.boards.findFirst({
    where: eq(boards.slug, boardSlug),
  });

  if (!board) return null;

  const [allCategories, user, category] = await Promise.all([
    db.select().from(categories).orderBy(categories.sortOrder),
    getCurrentUser(db),
    db.query.categories.findFirst({
      where: eq(categories.id, board.categoryId),
    }),
  ]);

  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  // 공지사항 (고정 글)
  const pinnedPosts = await db
    .select({
      id: posts.id,
      title: posts.title,
      prefix: posts.prefix,
      views: posts.views,
      upvotes: posts.upvotes,
      createdAt: posts.createdAt,
      authorId: posts.authorId,
      authorNickname: users.nickname,
      isPinned: posts.isPinned,
      commentCount: sql<number>`(SELECT COUNT(*) FROM comments WHERE post_id = ${posts.id})`,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .where(and(eq(posts.boardId, board.id), eq(posts.isDeleted, false), eq(posts.isPinned, true)))
    .orderBy(desc(posts.createdAt));

  // 일반 글
  const normalPosts = await db
    .select({
      id: posts.id,
      title: posts.title,
      prefix: posts.prefix,
      views: posts.views,
      upvotes: posts.upvotes,
      createdAt: posts.createdAt,
      authorId: posts.authorId,
      authorNickname: users.nickname,
      isPinned: posts.isPinned,
      commentCount: sql<number>`(SELECT COUNT(*) FROM comments WHERE post_id = ${posts.id})`,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .where(and(eq(posts.boardId, board.id), eq(posts.isDeleted, false), eq(posts.isPinned, false)))
    .orderBy(desc(posts.createdAt))
    .limit(pageSize)
    .offset(offset);

  // 전체 글 수 (페이지네이션용)
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .where(and(eq(posts.boardId, board.id), eq(posts.isDeleted, false), eq(posts.isPinned, false)));

  const totalPages = Math.ceil(count / pageSize);

  return {
    board,
    category,
    categories: allCategories,
    pinnedPosts,
    posts: normalPosts,
    user,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount: count,
    },
  };
}

export default async function BoardPage({ params, searchParams }: PageProps) {
  const { boardSlug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam || "1", 10));

  const data = await getData(boardSlug, page);

  if (!data) {
    notFound();
  }

  const { board, category, categories, pinnedPosts, posts, user, pagination } = data;

  return (
    <div className="min-h-screen">
      <Header
        user={user ? { id: user.id, nickname: user.nickname, role: user.role } : null}
        categories={categories}
      />

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* 게시판 헤더 */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
              <Link href="/" className="hover:text-blue-600">
                홈
              </Link>
              <span>/</span>
              <span>{category?.name}</span>
            </div>
            <h1 className="text-2xl font-bold">{board.name}</h1>
            {board.description && (
              <p className="text-gray-600 mt-1">{board.description}</p>
            )}
          </div>
          {user && (
            <Link href={`/write?board=${board.slug}`}>
              <Button>
                <PenSquare className="w-4 h-4 mr-2" />
                글쓰기
              </Button>
            </Link>
          )}
        </div>

        {/* 게시글 목록 */}
        <Card>
          <CardContent className="p-0">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr className="text-sm text-gray-600">
                  <th className="py-3 px-4 text-left font-medium w-16">말머리</th>
                  <th className="py-3 px-4 text-left font-medium">제목</th>
                  <th className="py-3 px-4 text-center font-medium w-24 hidden sm:table-cell">
                    작성자
                  </th>
                  <th className="py-3 px-4 text-center font-medium w-20 hidden md:table-cell">
                    시간
                  </th>
                  <th className="py-3 px-4 text-center font-medium w-16 hidden sm:table-cell">
                    조회
                  </th>
                  <th className="py-3 px-4 text-center font-medium w-16 hidden sm:table-cell">
                    추천
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {/* 공지사항 */}
                {pinnedPosts.map((post) => (
                  <tr key={post.id} className="bg-blue-50/50 hover:bg-blue-50">
                    <td className="py-3 px-4">
                      <Badge variant="default" className="text-xs">
                        <Pin className="w-3 h-3 mr-1" />
                        공지
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/p/${post.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600"
                      >
                        {post.title}
                        {Number(post.commentCount) > 0 && (
                          <span className="text-blue-500 text-sm ml-1">
                            [{post.commentCount}]
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-600 hidden sm:table-cell">
                      {post.authorNickname}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden md:table-cell">
                      {getRelativeTime(new Date(post.createdAt))}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden sm:table-cell">
                      {formatNumber(post.views)}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden sm:table-cell">
                      {post.upvotes}
                    </td>
                  </tr>
                ))}

                {/* 일반 글 */}
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      {post.prefix && (
                        <Badge variant="outline" className="text-xs">
                          {post.prefix}
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/p/${post.id}`}
                        className="text-gray-900 hover:text-blue-600"
                      >
                        {post.title}
                        {Number(post.commentCount) > 0 && (
                          <span className="text-blue-500 text-sm ml-1">
                            [{post.commentCount}]
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-600 hidden sm:table-cell">
                      {post.authorNickname}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden md:table-cell">
                      {getRelativeTime(new Date(post.createdAt))}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden sm:table-cell">
                      {formatNumber(post.views)}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-500 hidden sm:table-cell">
                      {post.upvotes}
                    </td>
                  </tr>
                ))}

                {posts.length === 0 && pinnedPosts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">
                      게시글이 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* 페이지네이션 */}
        {pagination.totalPages > 1 && (
          <div className="flex justify-center gap-1 mt-6">
            {pagination.currentPage > 1 && (
              <Link href={`/b/${board.slug}?page=${pagination.currentPage - 1}`}>
                <Button variant="outline" size="sm">
                  이전
                </Button>
              </Link>
            )}
            {Array.from({ length: Math.min(10, pagination.totalPages) }, (_, i) => {
              const start = Math.max(1, pagination.currentPage - 5);
              const pageNum = start + i;
              if (pageNum > pagination.totalPages) return null;
              return (
                <Link key={pageNum} href={`/b/${board.slug}?page=${pageNum}`}>
                  <Button
                    variant={pageNum === pagination.currentPage ? "default" : "outline"}
                    size="sm"
                  >
                    {pageNum}
                  </Button>
                </Link>
              );
            })}
            {pagination.currentPage < pagination.totalPages && (
              <Link href={`/b/${board.slug}?page=${pagination.currentPage + 1}`}>
                <Button variant="outline" size="sm">
                  다음
                </Button>
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
