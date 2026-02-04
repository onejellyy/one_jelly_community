"use client";

import Link from "next/link";
import { TrendingUp, Vote, MessageSquare } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  user: { id: number; nickname: string } | null;
  popularKeywords: { keyword: string; score: number }[];
}

export function Sidebar({ user, popularKeywords }: SidebarProps) {
  return (
    <aside className="w-full lg:w-72 space-y-4">
      {/* 로그인 박스 */}
      {!user && (
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-600 mb-3">
              로그인하고 커뮤니티에 참여하세요!
            </p>
            <div className="flex gap-2">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  로그인
                </Button>
              </Link>
              <Link href="/register" className="flex-1">
                <Button className="w-full" size="sm">
                  회원가입
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 실시간 인기검색어 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-red-500" />
            실시간 인기검색어
          </CardTitle>
        </CardHeader>
        <CardContent>
          {popularKeywords.length > 0 ? (
            <ol className="space-y-1">
              {popularKeywords.slice(0, 10).map((item, index) => (
                <li key={item.keyword}>
                  <Link
                    href={`/search?q=${encodeURIComponent(item.keyword)}`}
                    className="flex items-center gap-2 py-1 text-sm hover:text-blue-600"
                  >
                    <span
                      className={`w-5 text-center font-medium ${
                        index < 3 ? "text-red-500" : "text-gray-400"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="truncate">{item.keyword}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-gray-500">검색어가 없습니다</p>
          )}
        </CardContent>
      </Card>

      {/* 투표/설문 슬롯 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Vote className="w-4 h-4 text-blue-500" />
            오늘의 투표
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-3">
            현재 진행중인 투표가 없습니다
          </p>
        </CardContent>
      </Card>

      {/* 광고 슬롯 */}
      <Card className="bg-gray-50">
        <CardContent className="py-8">
          <div className="text-center text-gray-400 text-sm">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            광고 영역
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
