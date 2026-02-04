import Link from "next/link";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, categories, boards, posts, users, searchKeywords } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getRelativeTime, formatNumber } from "@/lib/utils";
import { desc, eq, and, gte, sql } from "drizzle-orm";
import { Eye, ThumbsUp, Crown } from "lucide-react";

export const runtime = "edge";

async function getData() {
  const { env } = getRequestContext();
  const db = getDb(env.DB);

  const [allCategories, allBoards, user, popularKeywordsList] = await Promise.all([
    db.select().from(categories).orderBy(categories.sortOrder),
    db.select().from(boards).orderBy(boards.sortOrder),
    getCurrentUser(db),
    db.select().from(searchKeywords).orderBy(desc(searchKeywords.score)).limit(10),
  ]);

  // 카테고리별 최신글 (각 카테고리별로 게시판들의 글)
  const categoryBoards = allCategories.map((cat) => ({
    ...cat,
    boards: allBoards.filter((b) => b.categoryId === cat.id),
  }));

  // 각 게시판별 최신글 5개씩
  const boardsWithPosts = await Promise.all(
    allBoards.map(async (board) => {
      const boardPosts = await db
        .select({
          id: posts.id,
          title: posts.title,
          prefix: posts.prefix,
          views: posts.views,
          upvotes: posts.upvotes,
          createdAt: posts.createdAt,
          authorNickname: users.nickname,
          commentCount: sql<number>`(SELECT COUNT(*) FROM comments WHERE post_id = ${posts.id})`,
        })
        .from(posts)
        .leftJoin(users, eq(posts.authorId, users.id))
        .where(and(eq(posts.boardId, board.id), eq(posts.isDeleted, false)))
        .orderBy(desc(posts.createdAt))
        .limit(5);

      return { ...board, posts: boardPosts };
    })
  );

  // 헤드라인 (가장 인기 있는 글)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const headline = await db
    .select({
      id: posts.id,
      title: posts.title,
      content: posts.content,
      views: posts.views,
      upvotes: posts.upvotes,
      createdAt: posts.createdAt,
      authorNickname: users.nickname,
      boardName: boards.name,
      boardSlug: boards.slug,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(boards, eq(posts.boardId, boards.id))
    .where(and(eq(posts.isDeleted, false), gte(posts.createdAt, today)))
    .orderBy(desc(sql`${posts.upvotes} * 3 + ${posts.views} * 0.01 - ${posts.downvotes} * 2`))
    .limit(1);

  return {
    categories: allCategories,
    categoryBoards,
    boardsWithPosts,
    headline: headline[0] || null,
    user,
    popularKeywords: popularKeywordsList,
  };
}

export default async function HomePage() {
  const { categories, categoryBoards, boardsWithPosts, headline, user, popularKeywords } =
    await getData();

  return (
    <div className="min-h-screen">
      <Header
        user={user ? { id: user.id, nickname: user.nickname, role: user.role } : null}
        categories={categories}
      />

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* 메인 컨텐츠 */}
          <div className="flex-1 space-y-6">
            {/* 헤드라인 */}
            {headline && (
              <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
                <CardHeader>
                  <div className="flex items-center gap-2 text-sm text-blue-600 mb-2">
                    <Crown className="w-4 h-4" />
                    <span>오늘의 인기글</span>
                    <Badge variant="secondary">{headline.boardName}</Badge>
                  </div>
                  <Link href={`/p/${headline.id}`}>
                    <CardTitle className="text-xl hover:text-blue-600 transition-colors">
                      {headline.title}
                    </CardTitle>
                  </Link>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600 line-clamp-2 mb-3">
                    {headline.content.substring(0, 150)}...
                  </p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>{headline.authorNickname}</span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-4 h-4" /> {formatNumber(headline.views)}
                    </span>
                    <span className="flex items-center gap-1">
                      <ThumbsUp className="w-4 h-4" /> {headline.upvotes}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 카테고리별 게시판 블록 */}
            {categoryBoards.map((category) => (
              <section key={category.id} id={category.slug}>
                <h2 className="text-lg font-semibold mb-3 text-gray-800">{category.name}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {boardsWithPosts
                    .filter((b) => b.categoryId === category.id)
                    .map((board) => (
                      <Card key={board.id}>
                        <CardHeader className="pb-2">
                          <Link href={`/b/${board.slug}`}>
                            <CardTitle className="text-base hover:text-blue-600">
                              {board.name}
                            </CardTitle>
                          </Link>
                        </CardHeader>
                        <CardContent>
                          {board.posts.length > 0 ? (
                            <ul className="space-y-1.5">
                              {board.posts.map((post) => (
                                <li key={post.id}>
                                  <Link
                                    href={`/p/${post.id}`}
                                    className="flex items-center gap-2 text-sm hover:text-blue-600"
                                  >
                                    {post.prefix && (
                                      <Badge variant="outline" className="text-xs py-0">
                                        {post.prefix}
                                      </Badge>
                                    )}
                                    <span className="truncate flex-1">{post.title}</span>
                                    {Number(post.commentCount) > 0 && (
                                      <span className="text-blue-500 text-xs">
                                        [{post.commentCount}]
                                      </span>
                                    )}
                                    <span className="text-gray-400 text-xs whitespace-nowrap">
                                      {getRelativeTime(new Date(post.createdAt))}
                                    </span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-gray-400">게시글이 없습니다</p>
                          )}
                          <Link
                            href={`/b/${board.slug}`}
                            className="block text-center text-sm text-gray-500 hover:text-blue-600 mt-3 pt-2 border-t"
                          >
                            더보기 &rarr;
                          </Link>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </section>
            ))}
          </div>

          {/* 사이드바 */}
          <Sidebar
            user={user ? { id: user.id, nickname: user.nickname } : null}
            popularKeywords={popularKeywords}
          />
        </div>
      </main>

      <footer className="border-t border-gray-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <p className="text-center text-sm text-gray-500">
            &copy; 2024 OneJelly Community. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
