"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Check, X, UserCog } from "lucide-react";

interface AdminActionsProps {
  type: "category" | "report" | "user";
  reportId?: number;
  postId?: number | null;
  userId?: number;
  currentRole?: string;
}

export function AdminActions({ type, reportId, postId, userId, currentRole }: AdminActionsProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");

  const handleResolveReport = async (action: "resolve" | "dismiss" | "hide") => {
    if (!reportId) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, postId }),
      });

      if (res.ok) {
        router.refresh();
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "처리에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleAdmin = async () => {
    if (!userId) return;

    const newRole = currentRole === "admin" ? "user" : "admin";
    if (!confirm(`이 사용자의 역할을 ${newRole}로 변경하시겠습니까?`)) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      if (res.ok) {
        router.refresh();
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "처리에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddCategory = async () => {
    if (!categoryName || !categorySlug) {
      alert("카테고리 이름과 슬러그를 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName, slug: categorySlug }),
      });

      if (res.ok) {
        setCategoryName("");
        setCategorySlug("");
        setShowForm(false);
        router.refresh();
      } else {
        const errorData = await res.json() as { error?: string };
        alert(errorData.error || "추가에 실패했습니다.");
      }
    } catch {
      alert("오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  if (type === "report") {
    return (
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleResolveReport("resolve")}
          disabled={isLoading}
          title="처리 완료"
        >
          <Check className="w-4 h-4 text-green-600" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleResolveReport("dismiss")}
          disabled={isLoading}
          title="무시"
        >
          <X className="w-4 h-4 text-gray-600" />
        </Button>
        {postId && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleResolveReport("hide")}
            disabled={isLoading}
            title="게시글 숨김"
            className="text-red-600"
          >
            숨김
          </Button>
        )}
      </div>
    );
  }

  if (type === "user") {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={handleToggleAdmin}
        disabled={isLoading}
        title={currentRole === "admin" ? "관리자 해제" : "관리자 지정"}
      >
        <UserCog className="w-4 h-4" />
      </Button>
    );
  }

  if (type === "category") {
    if (showForm) {
      return (
        <div className="mt-4 p-3 border rounded bg-gray-50">
          <h4 className="font-medium mb-2">새 카테고리 추가</h4>
          <div className="space-y-2">
            <Input
              placeholder="카테고리 이름"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
            />
            <Input
              placeholder="슬러그 (영문)"
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAddCategory} disabled={isLoading}>
                추가
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowForm(false)}
                disabled={isLoading}
              >
                취소
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <Button
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={() => setShowForm(true)}
      >
        <Plus className="w-4 h-4 mr-1" />
        카테고리 추가
      </Button>
    );
  }

  return null;
}
