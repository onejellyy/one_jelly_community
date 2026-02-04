import { redirect } from "next/navigation";
import Link from "next/link";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, categories, boards, reports, posts, comments, users } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Header } from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { desc, eq, sql } from "drizzle-orm";
import {
  LayoutDashboard,
  FolderTree,
  MessageSquareWarning,
  Users,
  FileText,
} from "lucide-react";
import { AdminActions } from "@/components/admin/AdminActions";

export const runtime = "edge";

async function getData() {
  const { env } = getRequestContext();
  const db = getDb(env.DB);

  const user = await getCurrentUser(db);

  if (!user || user.role !== "admin") {
    return null;
  }

  const [allCategories, allBoards, pendingReports, recentUsers, stats] = await Promise.all([
    db.select().from(categories).orderBy(categories.sortOrder),
    db.select().from(boards).orderBy(boards.sortOrder),
    db
      .select({
        id: reports.id,
        reason: reports.reason,
        createdAt: reports.createdAt,
        status: reports.status,
        postId: reports.postId,
        commentId: reports.commentId,
        reporterNickname: users.nickname,
      })
      .from(reports)
      .leftJoin(users, eq(reports.reporterId, users.id))
      .where(eq(reports.status, "pending"))
      .orderBy(desc(reports.createdAt))
      .limit(10),
    db.select().from(users).orderBy(desc(users.createdAt)).limit(10),
    {
      totalUsers: (await db.select({ count: sql<number>`count(*)` }).from(users))[0].count,
      totalPosts: (await db.select({ count: sql<number>`count(*)` }).from(posts))[0].count,
      totalComments: (await db.select({ count: sql<number>`count(*)` }).from(comments))[0].count,
      pendingReports: (
        await db
          .select({ count: sql<number>`count(*)` })
          .from(reports)
          .where(eq(reports.status, "pending"))
      )[0].count,
    },
  ]);

  return {
    user,
    categories: allCategories,
    boards: allBoards,
    pendingReports,
    recentUsers,
    stats,
  };
}

export default async function AdminPage() {
  const data = await getData();

  if (!data) {
    redirect("/login");
  }

  const { user, categories, boards, pendingReports, recentUsers, stats } = data;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        user={{ id: user.id, nickname: user.nickname, role: user.role }}
        categories={categories}
      />

      <main className="max-w-7xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold flex items-center gap-2 mb-6">
          <LayoutDashboard className="w-6 h-6" />
          관리자 대시보드
        </h1>

        {/* 통계 카드 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <Users className="w-8 h-8 text-blue-500" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalUsers}</p>
                  <p className="text-sm text-gray-500">전체 회원</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <FileText className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalPosts}</p>
                  <p className="text-sm text-gray-500">전체 게시글</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <MessageSquareWarning className="w-8 h-8 text-yellow-500" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalComments}</p>
                  <p className="text-sm text-gray-500">전체 댓글</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <MessageSquareWarning className="w-8 h-8 text-red-500" />
                <div>
                  <p className="text-2xl font-bold">{stats.pendingReports}</p>
                  <p className="text-sm text-gray-500">대기 중인 신고</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 카테고리/게시판 관리 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FolderTree className="w-5 h-5" />
                카테고리 &amp; 게시판
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {categories.map((category) => (
                  <div key={category.id} className="border rounded p-3">
                    <h4 className="font-medium">{category.name}</h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {boards
                        .filter((b) => b.categoryId === category.id)
                        .map((board) => (
                          <Badge key={board.id} variant="secondary">
                            {board.name}
                          </Badge>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
              <AdminActions type="category" />
            </CardContent>
          </Card>

          {/* 신고 목록 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquareWarning className="w-5 h-5 text-red-500" />
                대기 중인 신고
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pendingReports.length > 0 ? (
                <div className="space-y-3">
                  {pendingReports.map((report) => (
                    <div
                      key={report.id}
                      className="border rounded p-3 flex items-start justify-between"
                    >
                      <div>
                        <p className="text-sm text-gray-600">{report.reason}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {report.reporterNickname} · {formatDate(new Date(report.createdAt))}
                        </p>
                        {report.postId && (
                          <Link
                            href={`/p/${report.postId}`}
                            className="text-xs text-blue-600 hover:underline"
                          >
                            게시글 보기
                          </Link>
                        )}
                      </div>
                      <AdminActions type="report" reportId={report.id} postId={report.postId} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">
                  대기 중인 신고가 없습니다.
                </p>
              )}
            </CardContent>
          </Card>

          {/* 최근 가입 회원 */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5" />
                최근 가입 회원
              </CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr className="text-sm text-gray-600">
                    <th className="py-2 px-3 text-left">ID</th>
                    <th className="py-2 px-3 text-left">아이디</th>
                    <th className="py-2 px-3 text-left">닉네임</th>
                    <th className="py-2 px-3 text-left">역할</th>
                    <th className="py-2 px-3 text-left">가입일</th>
                    <th className="py-2 px-3 text-center">관리</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recentUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 px-3 text-sm">{u.id}</td>
                      <td className="py-2 px-3 text-sm">{u.username}</td>
                      <td className="py-2 px-3 text-sm">{u.nickname}</td>
                      <td className="py-2 px-3">
                        <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                          {u.role}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-sm text-gray-500">
                        {formatDate(new Date(u.createdAt))}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <AdminActions type="user" userId={u.id} currentRole={u.role} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
