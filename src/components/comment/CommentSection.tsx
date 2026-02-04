"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRelativeTime } from "@/lib/utils";
import { MessageSquare, Reply, Trash2, Flag } from "lucide-react";

interface Comment {
  id: number;
  content: string;
  createdAt: Date;
  parentId: number | null;
  authorId: number;
  authorNickname: string | null;
  isDeleted: boolean;
  replies?: Comment[];
}

interface CommentSectionProps {
  postId: number;
  comments: Comment[];
  user: { id: number; nickname: string } | null;
}

export function CommentSection({ postId, comments, user }: CommentSectionProps) {
  const router = useRouter();
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmitComment = async (parentId: number | null = null) => {
    if (!user) {
      alert("로그인이 필요합니다.");
      router.push("/login");
      return;
    }

    const content = parentId ? replyContent : newComment;
    if (!content.trim()) {
      alert("댓글 내용을 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), parentId }),
      });

      if (res.ok) {
        if (parentId) {
          setReplyContent("");
          setReplyTo(null);
        } else {
          setNewComment("");
        }
        router.refresh();
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "댓글 작성에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm("댓글을 삭제하시겠습니까?")) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        router.refresh();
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

  const renderComment = (comment: Comment, isReply = false) => {
    if (comment.isDeleted) {
      return (
        <div
          key={comment.id}
          className={`py-3 ${isReply ? "ml-8 border-l-2 pl-4" : "border-b"}`}
        >
          <p className="text-gray-400 italic">삭제된 댓글입니다.</p>
        </div>
      );
    }

    return (
      <div
        key={comment.id}
        className={`py-3 ${isReply ? "ml-8 border-l-2 pl-4 border-gray-200" : "border-b last:border-0"}`}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900">
              {comment.authorNickname || "익명"}
            </span>
            <span className="text-sm text-gray-500">
              {getRelativeTime(new Date(comment.createdAt))}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {!isReply && user && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                className="text-gray-500 text-xs"
              >
                <Reply className="w-3 h-3 mr-1" />
                답글
              </Button>
            )}
            {user?.id === comment.authorId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteComment(comment.id)}
                disabled={isLoading}
                className="text-red-500 text-xs"
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
        <p className="text-gray-700 whitespace-pre-wrap">{comment.content}</p>

        {/* 답글 입력 폼 */}
        {replyTo === comment.id && (
          <div className="mt-3 ml-4">
            <Textarea
              placeholder="답글을 입력하세요"
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              className="min-h-[80px]"
            />
            <div className="flex justify-end gap-2 mt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setReplyTo(null);
                  setReplyContent("");
                }}
              >
                취소
              </Button>
              <Button
                size="sm"
                onClick={() => handleSubmitComment(comment.id)}
                disabled={isLoading}
              >
                답글 작성
              </Button>
            </div>
          </div>
        )}

        {/* 대댓글 렌더링 */}
        {comment.replies?.map((reply) => renderComment(reply, true))}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="text-base flex items-center gap-2">
          <MessageSquare className="w-5 h-5" />
          댓글 {comments.length}개
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {/* 댓글 목록 */}
        <div className="divide-y">
          {comments.length > 0 ? (
            comments.map((comment) => renderComment(comment))
          ) : (
            <p className="py-8 text-center text-gray-500">
              첫 댓글을 작성해보세요!
            </p>
          )}
        </div>

        {/* 댓글 작성 */}
        <div className="p-4 border-t bg-gray-50">
          {user ? (
            <>
              <Textarea
                placeholder="댓글을 입력하세요"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="mb-3"
              />
              <div className="flex justify-end">
                <Button onClick={() => handleSubmitComment()} disabled={isLoading}>
                  댓글 작성
                </Button>
              </div>
            </>
          ) : (
            <p className="text-center text-gray-500 py-4">
              댓글을 작성하려면{" "}
              <a href="/login" className="text-blue-600 hover:underline">
                로그인
              </a>
              이 필요합니다.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
