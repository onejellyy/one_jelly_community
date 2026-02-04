"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft } from "lucide-react";

interface Board {
  id: number;
  name: string;
  slug: string;
}

export function WriteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const boardSlug = searchParams.get("board");
  const editId = searchParams.get("edit");

  const [boards, setBoards] = useState<Board[]>([]);
  const [selectedBoard, setSelectedBoard] = useState(boardSlug || "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [prefix, setPrefix] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // 게시판 목록 가져오기
    fetch("/api/boards")
      .then((res) => res.json() as Promise<{ boards?: Board[] }>)
      .then((data) => {
        setBoards(data.boards || []);
        if (boardSlug && !selectedBoard) {
          setSelectedBoard(boardSlug);
        }
      });

    // 수정 모드인 경우 기존 글 정보 가져오기
    if (editId) {
      fetch(`/api/posts/${editId}`)
        .then((res) => res.json() as Promise<{ post?: { title: string; content: string; prefix?: string; boardSlug: string } }>)
        .then((data) => {
          if (data.post) {
            setTitle(data.post.title);
            setContent(data.post.content);
            setPrefix(data.post.prefix || "");
            setSelectedBoard(data.post.boardSlug);
          }
        });
    }
  }, [boardSlug, editId, selectedBoard]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!selectedBoard) {
      setError("게시판을 선택해주세요.");
      return;
    }

    if (!title.trim()) {
      setError("제목을 입력해주세요.");
      return;
    }

    if (!content.trim()) {
      setError("내용을 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const url = editId ? `/api/posts/${editId}` : "/api/posts";
      const method = editId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardSlug: selectedBoard,
          title: title.trim(),
          content: content.trim(),
          prefix: prefix.trim() || null,
        }),
      });

      const data = await res.json() as { postId?: number; error?: string };

      if (res.ok) {
        router.push(`/p/${data.postId}`);
      } else {
        setError(data.error || "글 작성에 실패했습니다.");
      }
    } catch {
      setError("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-6">
          <Link
            href={selectedBoard ? `/b/${selectedBoard}` : "/"}
            className="inline-flex items-center text-gray-600 hover:text-blue-600"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            {selectedBoard ? "게시판으로" : "메인으로"}
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{editId ? "글 수정" : "새 글 작성"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="board" className="text-sm font-medium">
                    게시판
                  </label>
                  <select
                    id="board"
                    value={selectedBoard}
                    onChange={(e) => setSelectedBoard(e.target.value)}
                    disabled={isLoading || !!editId}
                    className="w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-sm"
                  >
                    <option value="">게시판 선택</option>
                    {boards.map((board) => (
                      <option key={board.id} value={board.slug}>
                        {board.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="prefix" className="text-sm font-medium">
                    말머리 (선택)
                  </label>
                  <Input
                    id="prefix"
                    type="text"
                    placeholder="예: 질문, 정보, 후기"
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="title" className="text-sm font-medium">
                  제목
                </label>
                <Input
                  id="title"
                  type="text"
                  placeholder="제목을 입력하세요"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="content" className="text-sm font-medium">
                  내용
                </label>
                <Textarea
                  id="content"
                  placeholder="내용을 입력하세요"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  disabled={isLoading}
                  className="min-h-[300px]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                  disabled={isLoading}
                >
                  취소
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "저장 중..." : editId ? "수정하기" : "작성하기"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
