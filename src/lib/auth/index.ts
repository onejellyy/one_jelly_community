import { compare, hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { users, sessions, type User } from "@/lib/db/schema";
import { generateSessionId } from "@/lib/utils";

const SESSION_COOKIE_NAME = "session_id";
const SESSION_EXPIRY_DAYS = 7;

// 비밀번호 해시 생성
export async function hashPassword(password: string): Promise<string> {
  return hash(password, 12);
}

// 비밀번호 검증
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return compare(password, hashedPassword);
}

// 세션 생성
export async function createSession(db: ReturnType<typeof getDb>, userId: number): Promise<string> {
  const sessionId = generateSessionId();
  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
  });

  return sessionId;
}

// 세션 쿠키 설정
export async function setSessionCookie(sessionId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60,
    path: "/",
  });
}

// 현재 세션에서 유저 가져오기
export async function getCurrentUser(db: ReturnType<typeof getDb>): Promise<User | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionId) return null;

  const session = await db.query.sessions.findFirst({
    where: eq(sessions.id, sessionId),
  });

  if (!session || session.expiresAt < new Date()) {
    // 만료된 세션 삭제
    if (session) {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
    }
    return null;
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.userId),
  });

  return user || null;
}

// 로그아웃 (세션 삭제)
export async function logout(db: ReturnType<typeof getDb>) {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionId) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    cookieStore.delete(SESSION_COOKIE_NAME);
  }
}

// 회원가입
export async function register(
  db: ReturnType<typeof getDb>,
  username: string,
  nickname: string,
  password: string
): Promise<{ success: boolean; error?: string; user?: User }> {
  // 아이디 중복 체크
  const existing = await db.query.users.findFirst({
    where: eq(users.username, username),
  });

  if (existing) {
    return { success: false, error: "이미 존재하는 아이디입니다." };
  }

  const passwordHash = await hashPassword(password);

  const [newUser] = await db
    .insert(users)
    .values({
      username,
      nickname,
      passwordHash,
      role: "user",
    })
    .returning();

  return { success: true, user: newUser };
}

// 로그인
export async function login(
  db: ReturnType<typeof getDb>,
  username: string,
  password: string
): Promise<{ success: boolean; error?: string; sessionId?: string; user?: User }> {
  const user = await db.query.users.findFirst({
    where: eq(users.username, username),
  });

  if (!user) {
    return { success: false, error: "아이디 또는 비밀번호가 일치하지 않습니다." };
  }

  const isValid = await verifyPassword(password, user.passwordHash);

  if (!isValid) {
    return { success: false, error: "아이디 또는 비밀번호가 일치하지 않습니다." };
  }

  const sessionId = await createSession(db, user.id);

  return { success: true, sessionId, user };
}
