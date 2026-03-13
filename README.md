# 🌸 menga-dux

> **Bahasa Indonesia** | [English](#english) | [Português Brasileiro](#português-brasileiro) | [中文](#中文) | [日本語](#日本語)

---

## 🇮🇩 Bahasa Indonesia

### Apa itu menga-dux?

**menga-dux** adalah aplikasi web baca manga berbasis **Next.js 16** yang dibuat sebagai **proyek eksperimen pribadi** untuk menguji kemampuan **ZenRows API** dalam melakukan web scraping pada situs komiku.org. Proyek ini bukan produk komersial dan tidak ditujukan untuk deployment publik.

### Kenapa tidak di-deploy?

> Proyek ini **tidak layak untuk production** karena beberapa alasan:

- **ZenRows API berbayar** — setiap request scraping mengonsumsi kredit. Jika di-deploy publik, kredit akan habis sangat cepat karena banyak user
- **Scraping bukan solusi stabil** — struktur HTML komiku.org bisa berubah kapan saja dan langsung mematikan fitur utama
- **Legalitas scraping** — belum ada izin resmi dari komiku.org untuk mengambil konten mereka
- **Tujuan murni edukasi** — proyek ini hanya untuk belajar ZenRows, Next.js App Router, Supabase, dan Firebase dalam satu proyek
- **Tidak ada CDN & caching** — tanpa caching agresif, setiap user yang buka halaman akan trigger scraping baru

### Apa yang diuji coba?

- Web scraping dengan **ZenRows API** (js_render, wait, mode auto)
- **Next.js 16 App Router** dengan TypeScript
- **Firebase Authentication** (Google Login)
- **Supabase** sebagai database rating komunitas
- **Middleware** Next.js untuk proteksi route
- Sistem **guest login** dengan verifikasi matematika dasar

### Tech Stack

| Teknologi | Versi | Fungsi |
|-----------|-------|--------|
| Next.js | 16.x | Framework utama, App Router |
| React | 19.x | UI rendering |
| TypeScript | 5.x | Type safety |
| Tailwind CSS | 4.x | Seluruh styling |
| Firebase | 11.x | Google Authentication |
| Supabase | 2.x | Database rating komunitas |
| Axios | 1.x | HTTP request ke ZenRows |
| Cheerio | 1.x | HTML parsing / scraping |
| SweetAlert2 | 11.x | Dialog konfirmasi logout |
| ZenRows | API | Web scraping dengan JS render |

### Struktur Folder

```
menga-dux/
└── src/
    ├── app/
    │   ├── layout.tsx          # Root layout
    │   ├── page.tsx            # Halaman utama + reader manga
    │   ├── styles/
    │   │   └── globals.css     # Global CSS
    │   ├── login/
    │   │   └── page.tsx        # Halaman login
    │   └── api/
    │       ├── komik/
    │       │   └── route.ts    # Scraping komiku.org
    │       ├── chapter/
    │       │   └── route.ts    # Scraping gambar chapter
    │       └── crud/
    │           └── route.ts    # CRUD rating Supabase
    ├── middleware.ts            # Proteksi route /login
    └── lib/
        ├── firebase.ts         # Firebase config & auth
        └── supabase.ts         # Supabase client
```

### SQL Script — Buat Database di Supabase

Buka **Supabase Dashboard → SQL Editor → New Query**, paste script berikut:

```sql
-- Buat tabel utama
CREATE TABLE mangadux (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  manga_id     TEXT        NOT NULL,
  manga_title  TEXT        NOT NULL,
  user_id      TEXT        NOT NULL,
  user_email   TEXT        NOT NULL,
  rating       INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Constraint: 1 user hanya boleh rating 1 kali per manga
ALTER TABLE mangadux
  ADD CONSTRAINT uq_manga_user UNIQUE (manga_id, user_id);

-- Index untuk mempercepat query
CREATE INDEX idx_mangadux_manga_id ON mangadux (manga_id);
CREATE INDEX idx_mangadux_user_id  ON mangadux (user_id);

-- Trigger auto-update kolom updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_mangadux_updated_at
  BEFORE UPDATE ON mangadux
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Nonaktifkan RLS karena pakai service key di server
ALTER TABLE mangadux DISABLE ROW LEVEL SECURITY;
```

### Cara Menjalankan

```bash
# 1. Clone dan install
git clone https://github.com/jojohyperbackend-hub/menga-dux.git
cd menga-dux
npm install

# 2. Isi .env.local
cp .env.example .env.local
# isi semua key yang dibutuhkan

# 3. Jalankan dev server
npm run dev
# buka http://localhost:3000
```

### Environment Variables

```env
# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=

# Supabase (service key — server only)
SUPABASE_URL=
SUPABASE_SERVICE_KEY=

# ZenRows
ZENROWS_API_KEY=
```

---

## 🇺🇸 English

### What is menga-dux?

**menga-dux** is a manga reading web application built with **Next.js 16**, created as a **personal experiment** to test the capabilities of the **ZenRows API** for web scraping on komiku.org. This is not a commercial product and is not intended for public deployment.

### Why is it not deployed?

> This project is **not production-ready** for several reasons:

- **ZenRows API costs credits** — every scraping request consumes credits. If deployed publicly, credits would be exhausted very quickly with multiple users
- **Scraping is unstable** — komiku.org's HTML structure can change at any time and immediately break the main feature
- **Legal concerns** — no official permission from komiku.org to scrape their content
- **Purely educational** — built only to learn ZenRows, Next.js App Router, Supabase, and Firebase in a single project
- **No CDN & caching** — without aggressive caching, every user opening the page triggers a new scraping request

### What was tested?

- Web scraping with **ZenRows API** (js_render, wait, auto mode)
- **Next.js 16 App Router** with TypeScript
- **Firebase Authentication** (Google Login)
- **Supabase** as a community rating database
- Next.js **Middleware** for route protection
- **Guest login** system with basic math verification

### Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 16.x | Main framework, App Router |
| React | 19.x | UI rendering |
| TypeScript | 5.x | Type safety |
| Tailwind CSS | 4.x | All styling |
| Firebase | 11.x | Google Authentication |
| Supabase | 2.x | Community rating database |
| Axios | 1.x | HTTP requests to ZenRows |
| Cheerio | 1.x | HTML parsing / scraping |
| SweetAlert2 | 11.x | Logout confirmation dialog |
| ZenRows | API | Web scraping with JS render |

### SQL Script — Create Database in Supabase

Open **Supabase Dashboard → SQL Editor → New Query**, paste the following:

```sql
-- Create main table
CREATE TABLE mangadux (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  manga_id     TEXT        NOT NULL,
  manga_title  TEXT        NOT NULL,
  user_id      TEXT        NOT NULL,
  user_email   TEXT        NOT NULL,
  rating       INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Constraint: 1 user can only rate 1 time per manga
ALTER TABLE mangadux
  ADD CONSTRAINT uq_manga_user UNIQUE (manga_id, user_id);

-- Index to speed up queries
CREATE INDEX idx_mangadux_manga_id ON mangadux (manga_id);
CREATE INDEX idx_mangadux_user_id  ON mangadux (user_id);

-- Trigger to auto-update updated_at column
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_mangadux_updated_at
  BEFORE UPDATE ON mangadux
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Disable RLS since we use service key on the server
ALTER TABLE mangadux DISABLE ROW LEVEL SECURITY;
```

### How to Run

```bash
# 1. Clone and install
git clone https://github.com/jojohyperbackend-hub/menga-dux.git
cd menga-dux
npm install

# 2. Fill in .env.local
cp .env.example .env.local
# fill in all required keys

# 3. Run dev server
npm run dev
# open http://localhost:3000
```

---

## 🇧🇷 Português Brasileiro

### O que é o menga-dux?

**menga-dux** é uma aplicação web de leitura de mangá construída com **Next.js 16**, criada como um **experimento pessoal** para testar as capacidades da **ZenRows API** para web scraping no site komiku.org. Este não é um produto comercial e não é destinado para implantação pública.

### Por que não está em produção?

> Este projeto **não está pronto para produção** por várias razões:

- **ZenRows API consome créditos** — cada requisição de scraping consome créditos. Se implantado publicamente, os créditos seriam esgotados muito rapidamente com múltiplos usuários
- **Scraping é instável** — a estrutura HTML do komiku.org pode mudar a qualquer momento e quebrar imediatamente o recurso principal
- **Questões legais** — sem permissão oficial do komiku.org para raspar seu conteúdo
- **Puramente educacional** — construído apenas para aprender ZenRows, Next.js App Router, Supabase e Firebase em um único projeto
- **Sem CDN e cache** — sem cache agressivo, cada usuário que abrir a página dispara uma nova requisição de scraping

### O que foi testado?

- Web scraping com **ZenRows API** (js_render, wait, modo auto)
- **Next.js 16 App Router** com TypeScript
- **Firebase Authentication** (Login com Google)
- **Supabase** como banco de dados de avaliações da comunidade
- **Middleware** do Next.js para proteção de rotas
- Sistema de **login como convidado** com verificação de matemática básica

### Tech Stack

| Tecnologia | Versão | Finalidade |
|------------|--------|------------|
| Next.js | 16.x | Framework principal, App Router |
| React | 19.x | Renderização de UI |
| TypeScript | 5.x | Segurança de tipos |
| Tailwind CSS | 4.x | Todo o estilo |
| Firebase | 11.x | Autenticação Google |
| Supabase | 2.x | Banco de dados de avaliações |
| Axios | 1.x | Requisições HTTP para ZenRows |
| Cheerio | 1.x | Parsing HTML / scraping |
| SweetAlert2 | 11.x | Diálogo de confirmação de logout |
| ZenRows | API | Web scraping com renderização JS |

### Script SQL — Criar Banco de Dados no Supabase

Abra **Supabase Dashboard → SQL Editor → New Query**, cole o seguinte:

```sql
-- Criar tabela principal
CREATE TABLE mangadux (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  manga_id     TEXT        NOT NULL,
  manga_title  TEXT        NOT NULL,
  user_id      TEXT        NOT NULL,
  user_email   TEXT        NOT NULL,
  rating       INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Restrição: 1 usuário só pode avaliar 1 vez por mangá
ALTER TABLE mangadux
  ADD CONSTRAINT uq_manga_user UNIQUE (manga_id, user_id);

-- Índices para acelerar consultas
CREATE INDEX idx_mangadux_manga_id ON mangadux (manga_id);
CREATE INDEX idx_mangadux_user_id  ON mangadux (user_id);

-- Trigger para atualizar automaticamente o campo updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_mangadux_updated_at
  BEFORE UPDATE ON mangadux
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Desativar RLS pois usamos service key no servidor
ALTER TABLE mangadux DISABLE ROW LEVEL SECURITY;
```

### Como Executar

```bash
# 1. Clone e instale
git clone https://github.com/jojohyperbackend-hub/menga-dux.git
cd menga-dux
npm install

# 2. Preencha o .env.local
cp .env.example .env.local
# preencha todas as chaves necessárias

# 3. Execute o servidor de desenvolvimento
npm run dev
# abra http://localhost:3000
```

---

## 🇨🇳 中文

### menga-dux 是什么？

**menga-dux** 是一个基于 **Next.js 16** 构建的漫画阅读网页应用，作为**个人实验项目**创建，用于测试 **ZenRows API** 在 komiku.org 网站上进行网页爬取的能力。这不是商业产品，也不打算公开部署。

### 为什么不部署上线？

> 该项目**不适合生产环境**，原因如下：

- **ZenRows API 需要消耗积分** — 每次爬取请求都会消耗积分。如果公开部署，多个用户使用会很快耗尽积分
- **爬取不稳定** — komiku.org 的 HTML 结构随时可能改变，立即导致主要功能崩溃
- **法律问题** — 未获得 komiku.org 的官方许可来抓取其内容
- **纯教育目的** — 仅用于在单个项目中学习 ZenRows、Next.js App Router、Supabase 和 Firebase
- **无 CDN 和缓存** — 没有积极的缓存策略，每个打开页面的用户都会触发新的爬取请求

### 测试了什么？

- 使用 **ZenRows API** 进行网页爬取（js_render、wait、auto 模式）
- 带 TypeScript 的 **Next.js 16 App Router**
- **Firebase 身份验证**（Google 登录）
- **Supabase** 作为社区评分数据库
- 用于路由保护的 Next.js **中间件**
- 带基础数学验证的**访客登录**系统

### 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Next.js | 16.x | 主框架，App Router |
| React | 19.x | UI 渲染 |
| TypeScript | 5.x | 类型安全 |
| Tailwind CSS | 4.x | 所有样式 |
| Firebase | 11.x | Google 身份验证 |
| Supabase | 2.x | 社区评分数据库 |
| Axios | 1.x | 向 ZenRows 发送 HTTP 请求 |
| Cheerio | 1.x | HTML 解析 / 爬取 |
| SweetAlert2 | 11.x | 登出确认对话框 |
| ZenRows | API | 带 JS 渲染的网页爬取 |

### SQL 脚本 — 在 Supabase 创建数据库

打开 **Supabase Dashboard → SQL Editor → New Query**，粘贴以下内容：

```sql
-- 创建主表
CREATE TABLE mangadux (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  manga_id     TEXT        NOT NULL,
  manga_title  TEXT        NOT NULL,
  user_id      TEXT        NOT NULL,
  user_email   TEXT        NOT NULL,
  rating       INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 约束：每个用户每部漫画只能评分一次
ALTER TABLE mangadux
  ADD CONSTRAINT uq_manga_user UNIQUE (manga_id, user_id);

-- 加速查询的索引
CREATE INDEX idx_mangadux_manga_id ON mangadux (manga_id);
CREATE INDEX idx_mangadux_user_id  ON mangadux (user_id);

-- 自动更新 updated_at 字段的触发器
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_mangadux_updated_at
  BEFORE UPDATE ON mangadux
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- 禁用 RLS，因为在服务器端使用 service key
ALTER TABLE mangadux DISABLE ROW LEVEL SECURITY;
```

### 如何运行

```bash
# 1. 克隆并安装
git clone https://github.com/jojohyperbackend-hub/menga-dux.git
cd menga-dux
npm install

# 2. 填写 .env.local
cp .env.example .env.local
# 填写所有必要的密钥

# 3. 运行开发服务器
npm run dev
# 打开 http://localhost:3000
```

---

## 🇯🇵 日本語

### menga-duxとは？

**menga-dux**は**Next.js 16**で作られたマンガ読書ウェブアプリです。**ZenRows API**のウェブスクレイピング能力をkomiku.orgサイトでテストするための**個人実験プロジェクト**として作られました。これは商業製品ではなく、公開デプロイを目的としていません。

### なぜデプロイしないのか？

> このプロジェクトは以下の理由から**本番環境には適していません**：

- **ZenRows APIはクレジットが必要** — スクレイピングリクエストごとにクレジットを消費します。公開デプロイすると、多くのユーザーが使用してクレジットがすぐになくなります
- **スクレイピングは不安定** — komiku.orgのHTML構造はいつでも変わる可能性があり、すぐにメイン機能が壊れます
- **法律上の問題** — komiku.orgからコンテンツをスクレイピングする公式許可がありません
- **純粋に教育目的** — 一つのプロジェクトでZenRows、Next.js App Router、Supabase、Firebaseを学ぶためだけに作られました
- **CDNとキャッシュなし** — 積極的なキャッシュなしでは、ページを開くユーザーごとに新しいスクレイピングリクエストが発生します

### 何をテストしたのか？

- **ZenRows API**を使ったウェブスクレイピング（js_render、wait、autoモード）
- TypeScriptを使った**Next.js 16 App Router**
- **Firebase認証**（Googleログイン）
- コミュニティ評価データベースとしての**Supabase**
- ルート保護のためのNext.js**ミドルウェア**
- 基本的な数学認証を使った**ゲストログイン**システム

### 技術スタック

| 技術 | バージョン | 目的 |
|------|-----------|------|
| Next.js | 16.x | メインフレームワーク、App Router |
| React | 19.x | UIレンダリング |
| TypeScript | 5.x | 型の安全性 |
| Tailwind CSS | 4.x | すべてのスタイリング |
| Firebase | 11.x | Google認証 |
| Supabase | 2.x | コミュニティ評価データベース |
| Axios | 1.x | ZenRowsへのHTTPリクエスト |
| Cheerio | 1.x | HTMLパース / スクレイピング |
| SweetAlert2 | 11.x | ログアウト確認ダイアログ |
| ZenRows | API | JSレンダリング付きウェブスクレイピング |

### SQLスクリプト — Supabaseでデータベースを作成

**Supabase Dashboard → SQL Editor → New Query**を開き、以下を貼り付けます：

```sql
-- メインテーブルを作成
CREATE TABLE mangadux (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  manga_id     TEXT        NOT NULL,
  manga_title  TEXT        NOT NULL,
  user_id      TEXT        NOT NULL,
  user_email   TEXT        NOT NULL,
  rating       INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 制約：1ユーザーはマンガごとに1回しか評価できない
ALTER TABLE mangadux
  ADD CONSTRAINT uq_manga_user UNIQUE (manga_id, user_id);

-- クエリを高速化するインデックス
CREATE INDEX idx_mangadux_manga_id ON mangadux (manga_id);
CREATE INDEX idx_mangadux_user_id  ON mangadux (user_id);

-- updated_atフィールドを自動更新するトリガー
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_mangadux_updated_at
  BEFORE UPDATE ON mangadux
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- サーバーでservice keyを使用するためRLSを無効化
ALTER TABLE mangadux DISABLE ROW LEVEL SECURITY;
```

### 実行方法

```bash
# 1. クローンしてインストール
git clone https://github.com/jojohyperbackend-hub/menga-dux.git
cd menga-dux
npm install

# 2. .env.localを記入
cp .env.example .env.local
# 必要なキーをすべて記入する

# 3. 開発サーバーを起動
npm run dev
# http://localhost:3000 を開く
```

---

## 📝 Catatan / Notes / Notas / 备注 / 注意事項

> 🌸 **menga-dux** dibuat untuk belajar, bukan untuk produksi.  
> 🌸 Built for learning, not for production.  
> 🌸 Construído para aprender, não para produção.  
> 🌸 为学习而构建，不用于生产。  
> 🌸 学習のために作られました。本番環境用ではありません。

---

*Developer: menga-dux project · Data sumber: komiku.org · menga-dux tidak menyimpan konten manga, hanya metadata dan rating.*
