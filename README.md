# 📱 手机入库出库登记系统

一个基于 Express + Vite + TypeScript + Tailwind CSS + Supabase 的全栈 Web 应用，用于手机的入库和出库登记管理。

**核心特性：**
- 🚀 前端：Vite + TypeScript + Tailwind CSS
- 🔧 后端：Express + TypeScript，提供 RESTful API
- 🗄️ 数据库：Supabase (PostgreSQL)
- 🔥 开发模式：Vite HMR + Express API，单进程启动
- 📦 生产模式：Express 静态服务 + API，高性能部署

## 快速开始

### 环境要求

- Node.js 18+
- pnpm 9+

### 1. 克隆项目

```bash
git clone https://github.com/chen-mu-xi/phone-inventory-system.git
cd phone-inventory-system
```

### 2. 安装依赖

```bash
pnpm install
```

### 3. 配置环境变量

复制 `.env.example` 为 `.env` 并填入你的 Supabase 配置：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
# Supabase 配置
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# 服务器配置
PORT=5000
NODE_ENV=development
```

> 💡 在 [Supabase](https://supabase.com) 创建项目后，可在项目设置 → API 中找到这些值。

### 4. 启动开发服务器

```bash
pnpm dev
```

启动后，在浏览器中打开 [http://localhost:5000](http://localhost:5000) 查看应用。

开发服务器支持热更新（HMR），修改代码后页面会自动刷新。

### 5. 构建生产版本

```bash
pnpm build
```

构建产物位于 `dist/`（前端）和 `dist-server/`（后端）目录。

### 6. 启动生产服务器

```bash
pnpm start
```

## 项目结构

```
├── server/                # 后端服务器目录
│   ├── server.ts          # Express 服务器入口
│   ├── routes/            # API 路由目录
│   │   └── index.ts       # 路由定义
│   ├── src/storage/       # 数据存储层
│   │   └── database/      # Supabase 数据库客户端
│   └── vite.ts            # Vite 集成逻辑
├── src/                   # 前端源码目录
│   ├── index.ts           # 前端应用入口（初始化）
│   ├── main.ts            # 前端主逻辑文件
│   ├── storage/database/  # 数据库 schema 和关系定义
│   └── index.css          # 全局样式（包含 Tailwind 指令）
├── scripts/               # 构建/开发/启动脚本
├── index.html             # HTML 入口文件
├── vite.config.ts         # Vite 配置
├── tailwind.config.js     # Tailwind CSS 配置
└── tsconfig.json          # TypeScript 配置
```

## 环境变量说明

| 变量名 | 说明 | 必填 |
|--------|------|------|
| `SUPABASE_URL` | Supabase 项目 URL | ✅ |
| `SUPABASE_ANON_KEY` | Supabase 匿名密钥 | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase 服务角色密钥（用于服务端操作） | ✅ |
| `PORT` | 服务器端口，默认 `5000` | ❌ |
| `NODE_ENV` | 运行环境：`development` / `production` | ❌ |

## 核心开发规范

### 依赖管理

**必须使用 pnpm 管理依赖**

```bash
# ✅ 安装依赖
pnpm install

# ✅ 添加新依赖
pnpm add package-name

# ✅ 添加开发依赖
pnpm add -D package-name
```

### API 开发

所有 API 路由以 `/api` 开头，使用 RESTful 设计。

### 样式开发

使用 Tailwind CSS，支持亮色/暗色模式自动切换。

## 技术栈

**前端：**
- 构建工具: Vite 7.x
- 语言: TypeScript 5.x
- 样式: Tailwind CSS 3.x

**后端：**
- 框架: Express 4.x
- 数据库: Supabase (PostgreSQL)
- ORM: Drizzle ORM

**工具：**
- 包管理器: pnpm 9+
- 运行时: Node.js 18+
- 开发工具: tsx (TypeScript 执行器)

## 部署

1. 运行 `pnpm build` 构建前后端
2. 将整个项目上传到服务器
3. 配置 `.env` 环境变量
4. 运行 `pnpm install --prod`
5. 运行 `pnpm start` 启动服务

## License

MIT
