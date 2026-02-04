import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, categories } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "drizzle-orm";

export const runtime = "edge";

export async function POST(request: NextRequest) {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);

    const user = await getCurrentUser(db);
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
    }

    const { name, slug } = await request.json() as { name: string; slug: string };

    if (!name || !slug) {
      return NextResponse.json({ error: "이름과 슬러그를 입력해주세요." }, { status: 400 });
    }

    // 최대 sortOrder 가져오기
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(sort_order), 0)` })
      .from(categories);

    const [newCategory] = await db
      .insert(categories)
      .values({
        name,
        slug,
        sortOrder: maxOrder + 1,
      })
      .returning();

    return NextResponse.json({ success: true, category: newCategory });
  } catch (error) {
    console.error("Create category error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
