import { NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getDb } from "@/lib/db";
import { logout } from "@/lib/auth";

export const runtime = "edge";

export async function POST() {
  try {
    const { env } = getRequestContext();
    const db = getDb(env.DB);

    await logout(db);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
