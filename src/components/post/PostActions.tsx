"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThumbsUp, ThumbsDown, Flag, Edit, Trash2 } from "lucide-react";

interface PostActionsProps {
  postId: number;
  upvotes: number;
  downvotes: number;
  userVote: number | null;
  isAuthor: boolean;
  isLoggedIn: boolean;
  boardSlug: string;
}

export function PostActions({
  postId,
  upvotes,
  downvotes,
  userVote,
  isAuthor,
  isLoggedIn,
  boardSlug,
}: PostActionsProps) {
  const router = useRouter();
  const [currentUpvotes, setCurrentUpvotes] = useState(upvotes);
  const [currentDownvotes, setCurrentDownvotes] = useState(downvotes);
  const [currentVote, setCurrentVote] = useState(userVote);
  const [isLoading, setIsLoading] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const handleVote = async (value: 1 | -1) => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      router.push("/login");
      return;
    }

    if (currentVote === value) {
      alert("이미 투표하셨습니다.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });

      if (res.ok) {
        const data = await res.json() as { upvotes: number; downvotes: number };
        setCurrentUpvotes(data.upvotes);
        setCurrentDownvotes(data.downvotes);
        setCurrentVote(value);
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "투표에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("정말 삭제하시겠습니까?")) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        router.push(`/b/${boardSlug}`);
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "삭제에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReport = async () => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      router.push("/login");
      return;
    }

    if (!reportReason.trim()) {
      alert("신고 사유를 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason }),
      });

      if (res.ok) {
        alert("신고가 접수되었습니다.");
        setShowReportModal(false);
        setReportReason("");
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "신고에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Card className="mb-6">
        <CardContent className="py-4">
          <div className="flex items-center justify-center gap-4">
            {/* 추천 */}
            <Button
              variant={currentVote === 1 ? "default" : "outline"}
              onClick={() => handleVote(1)}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <ThumbsUp className="w-4 h-4" />
              추천 {currentUpvotes}
            </Button>

            {/* 비추천 */}
            <Button
              variant={currentVote === -1 ? "destructive" : "outline"}
              onClick={() => handleVote(-1)}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <ThumbsDown className="w-4 h-4" />
              비추천 {currentDownvotes}
            </Button>

            {/* 신고 */}
            {!isAuthor && (
              <Button
                variant="ghost"
                onClick={() => setShowReportModal(true)}
                disabled={isLoading}
                className="text-gray-500"
              >
                <Flag className="w-4 h-4 mr-1" />
                신고
              </Button>
            )}

            {/* 작성자 전용 */}
            {isAuthor && (
              <>
                <Button
                  variant="ghost"
                  onClick={() => router.push(`/write?edit=${postId}`)}
                  className="text-gray-500"
                >
                  <Edit className="w-4 h-4 mr-1" />
                  수정
                </Button>
                <Button
                  variant="ghost"
                  onClick={handleDelete}
                  disabled={isLoading}
                  className="text-red-500 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  삭제
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 신고 모달 */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">게시글 신고</h3>
            <textarea
              className="w-full border rounded-md p-3 min-h-[100px] mb-4"
              placeholder="신고 사유를 입력해주세요"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowReportModal(false)}
                disabled={isLoading}
              >
                취소
              </Button>
              <Button onClick={handleReport} disabled={isLoading}>
                신고하기
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
