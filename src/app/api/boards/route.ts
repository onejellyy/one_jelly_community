import { NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb, boards } from "@/lib/db";

export const runtime = "edge";

export async function GET() {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);

    const allBoards = await db.select().from(boards).orderBy(boards.sortOrder);

    return NextResponse.json({ boards: allBoards });
  } catch (error) {
    console.error("Get boards error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
