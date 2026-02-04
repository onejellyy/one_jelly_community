# OneJelly Community

한국형 포털 커뮤니티 (MLB파크/클리앙/디시인사이드 스타일) MVP

## 기술 스택

- **Frontend**: Next.js 14+ (App Router), React, TypeScript
- **Styling**: TailwindCSS, shadcn/ui 스타일 컴포넌트
- **Database**: Cloudflare D1 (SQLite) + Drizzle ORM
- **Auth**: 세션 기반 인증 (bcryptjs)
- **Deploy**: Cloudflare Pages

## 주요 기능

- 메인 포털형 레이아웃 (헤드라인, 카테고리별 최신글, 실시간 인기검색어)
- 게시판 리스트 (표형, 페이지네이션)
- 게시글 CRUD (작성/읽기/수정/삭제)
- 댓글 (대댓글 1단 지원)
- 추천/비추천 시스템
- 신고 기능
- 통합 검색 (제목/본문, 게시판 필터)
- 관리자 페이지 (카테고리/게시판 관리, 신고 처리, 유저 권한)

## 로컬 개발

### 1. 의존성 설치

```bash
pnpm install
```

### 2. D1 데이터베이스 생성 (최초 1회)

```bash
# Cloudflare 로그인
wrangler login

# D1 데이터베이스 생성
wrangler d1 create one-jelly-db

# 생성된 database_id를 wrangler.toml에 입력
```

### 3. 로컬 DB 마이그레이션 & 시드

```bash
# 스키마 마이그레이션 (로컬)
wrangler d1 execute one-jelly-db --local --file=./drizzle/0000_init.sql

# 시드 데이터 입력 (로컬)
pnpm db:seed
```

### 4. 개발 서버 실행

```bash
pnpm dev
```

http://localhost:3000 에서 확인

### 테스트 계정

- **관리자**: admin / admin123
- **일반유저**: user1 / admin123

## Cloudflare Pages 배포

### 1. GitHub 저장소 연결

1. Cloudflare Dashboard → Pages → Create a project
2. Connect to Git → GitHub 저장소 선택
3. Build settings:
   - Framework preset: `Next.js`
   - Build command: `pnpm build:cf`
   - Build output directory: `.vercel/output/static`

### 2. D1 데이터베이스 바인딩

1. Pages project → Settings → Functions → D1 database bindings
2. Variable name: `DB`
3. D1 database: `one-jelly-db` 선택

### 3. 환경변수 설정

Pages project → Settings → Environment variables:

```
AUTH_SECRET=your-super-secret-key-change-in-production
```

### 4. 프로덕션 DB 마이그레이션

```bash
# 프로덕션 DB 스키마 적용
wrangler d1 execute one-jelly-db --remote --file=./drizzle/0000_init.sql

# 프로덕션 DB 시드 (선택)
pnpm db:seed:prod
```

### 5. 배포

GitHub에 push하면 자동 배포됩니다.

```bash
git add .
git commit -m "feat: initial community setup"
git push origin main
```

## 프로젝트 구조

```
src/
├── app/
│   ├── api/           # API 라우트
│   │   ├── auth/      # 인증 API
│   │   ├── posts/     # 게시글 API
│   │   ├── comments/  # 댓글 API
│   │   └── admin/     # 관리자 API
│   ├── admin/         # 관리자 페이지
│   ├── b/[boardSlug]/ # 게시판 페이지
│   ├── p/[postId]/    # 게시글 상세 페이지
│   ├── login/         # 로그인
│   ├── register/      # 회원가입
│   ├── search/        # 검색
│   ├── write/         # 글쓰기
│   └── page.tsx       # 메인 페이지
├── components/
│   ├── ui/            # UI 컴포넌트 (Button, Card, Input 등)
│   ├── layout/        # 레이아웃 컴포넌트 (Header, Sidebar)
│   ├── post/          # 게시글 관련 컴포넌트
│   ├── comment/       # 댓글 관련 컴포넌트
│   └── admin/         # 관리자 컴포넌트
├── lib/
│   ├── db/            # Drizzle 스키마 및 DB 유틸
│   ├── auth/          # 인증 유틸
│   └── utils.ts       # 공통 유틸리티
└── types/             # TypeScript 타입 정의
```

## DB 스키마

- `users` - 사용자 (아이디, 닉네임, 비밀번호 해시, 역할)
- `categories` - 카테고리
- `boards` - 게시판
- `posts` - 게시글
- `comments` - 댓글 (대댓글 지원)
- `post_votes` - 게시글 투표 (추천/비추천)
- `reports` - 신고
- `blocks` - 차단
- `search_keywords` - 인기 검색어
- `sessions` - 세션

## 인기글 점수 공식

```
score = upvotes × 3 + views × 0.01 - downvotes × 2
```

## 라이선스

MIT
