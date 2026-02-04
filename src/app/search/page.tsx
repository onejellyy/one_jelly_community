import Link from "next/link";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, posts, users, boards, categories, searchKeywords } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Header } from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getRelativeTime, formatNumber } from "@/lib/utils";
import { desc, eq, and, or, like, sql } from "drizzle-orm";
import { Search, Eye, ThumbsUp, MessageSquare } from "lucide-react";

export const runtime = "edge";

interface PageProps {
  searchParams: Promise<{ q?: string; board?: string; page?: string }>;
}

async function getData(query: string, boardSlug: string | null, page: number) {
  const { env } = getRequestContext();
  const db = getDb(env.DB);

  const [allCategories, user] = await Promise.all([
    db.select().from(categories).orderBy(categories.sortOrder),
    getCurrentUser(db),
  ]);

  if (!query) {
    return { categories: allCategories, user, results: [], totalCount: 0, totalPages: 0 };
  }

  // 검색어 기록 업데이트
  const existingKeyword = await db.query.searchKeywords.findFirst({
    where: eq(searchKeywords.keyword, query),
  });

  if (existingKeyword) {
    await db
      .update(searchKeywords)
      .set({
        score: sql`${searchKeywords.score} + 1`,
        lastSeenAt: new Date(),
      })
      .where(eq(searchKeywords.id, existingKeyword.id));
  } else {
    await db.insert(searchKeywords).values({ keyword: query });
  }

  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  // 검색 조건
  const searchConditions = [
    eq(posts.isDeleted, false),
    or(like(posts.title, `%${query}%`), like(posts.content, `%${query}%`)),
  ];

  // 게시판 필터
  if (boardSlug) {
    const board = await db.query.boards.findFirst({
      where: eq(boards.slug, boardSlug),
    });
    if (board) {
      searchConditions.push(eq(posts.boardId, board.id));
    }
  }

  // 검색 결과
  const results = await db
    .select({
      id: posts.id,
      title: posts.title,
      content: posts.content,
      prefix: posts.prefix,
      views: posts.views,
      upvotes: posts.upvotes,
      createdAt: posts.createdAt,
      authorNickname: users.nickname,
      boardName: boards.name,
      boardSlug: boards.slug,
      commentCount: sql<number>`(SELECT COUNT(*) FROM comments WHERE post_id = ${posts.id})`,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(boards, eq(posts.boardId, boards.id))
    .where(and(...searchConditions))
    .orderBy(desc(posts.createdAt))
    .limit(pageSize)
    .offset(offset);

  // 전체 결과 수
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .where(and(...searchConditions));

  const totalPages = Math.ceil(count / pageSize);

  // 게시판 목록 (필터용)
  const allBoards = await db.select().from(boards).orderBy(boards.sortOrder);

  return {
    categories: allCategories,
    user,
    results,
    totalCount: count,
    totalPages,
    boards: allBoards,
  };
}

export default async function SearchPage({ searchParams }: PageProps) {
  const { q: query = "", board: boardSlug = null, page: pageParam = "1" } = await searchParams;
  const page = Math.max(1, parseInt(pageParam, 10));

  const { categories, user, results, totalCount, totalPages, boards } = await getData(
    query,
    boardSlug,
    page
  );

  return (
    <div className="min-h-screen">
      <Header
        user={user ? { id: user.id, nickname: user.nickname, role: user.role } : null}
        categories={categories}
      />

      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Search className="w-6 h-6" />
            검색 결과
          </h1>
          {query && (
            <p className="text-gray-600 mt-1">
              &quot;{query}&quot; 검색 결과 {totalCount}건
            </p>
          )}
        </div>

        {/* 게시판 필터 */}
        {boards && boards.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Link href={`/search?q=${encodeURIComponent(query)}`}>
              <Badge variant={!boardSlug ? "default" : "outline"}>전체</Badge>
            </Link>
            {boards.map((board) => (
              <Link
                key={board.id}
                href={`/search?q=${encodeURIComponent(query)}&board=${board.slug}`}
              >
                <Badge variant={boardSlug === board.slug ? "default" : "outline"}>
                  {board.name}
                </Badge>
              </Link>
            ))}
          </div>
        )}

        {/* 검색 결과 */}
        {results.length > 0 ? (
          <div className="space-y-4">
            {results.map((post) => (
              <Card key={post.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="secondary" className="text-xs">
                          {post.boardName}
                        </Badge>
                        {post.prefix && (
                          <Badge variant="outline" className="text-xs">
                            {post.prefix}
                          </Badge>
                        )}
                      </div>
                      <Link href={`/p/${post.id}`}>
                        <h3 className="font-medium text-gray-900 hover:text-blue-600 line-clamp-1">
                          {post.title}
                        </h3>
                      </Link>
                      <p className="text-sm text-gray-500 line-clamp-2 mt-1">
                        {post.content.substring(0, 150)}
                      </p>
                      <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                        <span>{post.authorNickname}</span>
                        <span>{getRelativeTime(new Date(post.createdAt))}</span>
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          {formatNumber(post.views)}
                        </span>
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-4 h-4" />
                          {post.upvotes}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-4 h-4" />
                          {post.commentCount}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : query ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              검색 결과가 없습니다.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              검색어를 입력해주세요.
            </CardContent>
          </Card>
        )}

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-1 mt-6">
            {page > 1 && (
              <Link
                href={`/search?q=${encodeURIComponent(query)}${boardSlug ? `&board=${boardSlug}` : ""}&page=${page - 1}`}
              >
                <Button variant="outline" size="sm">
                  이전
                </Button>
              </Link>
            )}
            {Array.from({ length: Math.min(10, totalPages) }, (_, i) => {
              const start = Math.max(1, page - 5);
              const pageNum = start + i;
              if (pageNum > totalPages) return null;
              return (
                <Link
                  key={pageNum}
                  href={`/search?q=${encodeURIComponent(query)}${boardSlug ? `&board=${boardSlug}` : ""}&page=${pageNum}`}
                >
                  <Button variant={pageNum === page ? "default" : "outline"} size="sm">
                    {pageNum}
                  </Button>
                </Link>
              );
            })}
            {page < totalPages && (
              <Link
                href={`/search?q=${encodeURIComponent(query)}${boardSlug ? `&board=${boardSlug}` : ""}&page=${page + 1}`}
              >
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
