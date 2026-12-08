-- 자유게시판 + 블로그 + 사이트설정 D1 스키마
-- 적용: wrangler d1 execute global-board --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS posts (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  title TEXT NOT NULL,
  body  TEXT NOT NULL,
  ts    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id       TEXT PRIMARY KEY,
  post_id  TEXT NOT NULL,
  name     TEXT NOT NULL,
  body     TEXT NOT NULL,
  official INTEGER NOT NULL DEFAULT 0,
  ts       INTEGER NOT NULL
);

-- 블로그(법률 칼럼/소식) — 관리자만 작성, 누구나 열람
CREATE TABLE IF NOT EXISTS blog (
  id    TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  cat   TEXT,
  body  TEXT NOT NULL,
  ts    INTEGER NOT NULL
);

-- 사이트 정보(전화/주소/영업시간 등) — key/value
CREATE TABLE IF NOT EXISTS settings (
  k TEXT PRIMARY KEY,
  v TEXT
);

CREATE INDEX IF NOT EXISTS idx_posts_ts ON posts(ts);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_blog_ts ON blog(ts);

-- 연락하기 폼 상담 접수 (관리자 전용 조회)
CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  phone TEXT,
  lang TEXT,
  area TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inq_ts ON inquiries(ts);

-- 기본 사이트 정보(원하면 수정)
-- Private Google administrator allowlist and session tokens (not public settings).
CREATE TABLE IF NOT EXISTS admin_google_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  google_sub TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK(role IN ('admin','superadmin')),
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, subject TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires);
CREATE TABLE IF NOT EXISTS admin_login_attempts (bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_attempts_expiry ON admin_login_attempts(expires);

CREATE TABLE IF NOT EXISTS news_posts (
  id TEXT PRIMARY KEY,
  lang TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  cover TEXT NOT NULL DEFAULT '',
  cover_scale INTEGER NOT NULL DEFAULT 100,
  body TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (status IN ('draft','published')),
  pinned INTEGER NOT NULL DEFAULT 0,
  published_at INTEGER,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_news_public ON news_posts (lang, status, pinned DESC, published_at DESC, id DESC);

INSERT OR IGNORE INTO settings (k,v) VALUES
  ('phone','02 2277 2442'),
  ('email','global22772442@gmail.com'),
  ('address','서울특별시 중구 을지로 254, 3층 301호'),
  ('hours','평일 09:00 – 18:00'),
  ('kakao',''),
  ('blogUrl','https://blog.naver.com/lawsqare');
