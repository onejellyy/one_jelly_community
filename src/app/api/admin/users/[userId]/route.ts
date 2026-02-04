import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, users } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const runtime = "edge";

interface RouteParams {
  params: Promise<{ userId: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);
    const { userId: userIdParam } = await params;
    const userId = parseInt(userIdParam, 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const currentUser = await getCurrentUser(db);
    if (!currentUser || currentUser.role !== "admin") {
      return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
    }

    // 자기 자신은 변경 불가
    if (currentUser.id === userId) {
      return NextResponse.json({ error: "자신의 역할은 변경할 수 없습니다." }, { status: 400 });
    }

    const { role } = await request.json() as { role: "user" | "admin" };

    if (!["user", "admin"].includes(role)) {
      return NextResponse.json({ error: "잘못된 역할입니다." }, { status: 400 });
    }

    await db.update(users).set({ role }).where(eq(users.id, userId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
