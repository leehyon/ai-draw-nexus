# 部署指南

项目有两条部署路径：**自托管**（当前主要方式）和 **Cloudflare**（备选）。
两者的后端代码是同一份 —— `functions/api/_shared/*` 被 Express 服务和 Pages
Function 共用，所以两者行为一致。

## 架构

### 自托管（主要方式）

一个 Node 进程同时提供 API 和前端静态资源：

```
浏览器 → http://localhost:8790/
           ├── /api/*      → Express（src/server/index.ts）
           └── /*          → dist/ 静态文件（SPA fallback 到 index.html）
```

### Cloudflare（备选）

- **前端**：Cloudflare Pages（连接 GitHub 自动部署）
- **后端**：Cloudflare Workers（连接 GitHub 自动部署）

---

# 一、自托管部署

## 1. 构建

```bash
pnpm install
pnpm run build
```

会产出两份东西：

| 产物 | 来源 | 用途 |
|------|------|------|
| `dist/` | `vite build` | 前端静态文件 |
| `dist-server/` | `tsc -p tsconfig.server.json` | 编译后的后端 |

## 2. 配置

复制 `.env.example` 为 `.env` 并按需修改。`.env` 已被 git 忽略。

```bash
cp .env.example .env
```

关键变量：

| 名称 | 说明 |
|------|------|
| `AI_PROVIDER` | `openai` / `deepseek` / `copilot` / `custom` |
| `AI_BASE_URL` | API 地址。`copilot` 时可留空，后端按账号自动探测 |
| `AI_API_KEY` | API 密钥（`copilot` 时填 GitHub token） |
| `AI_MODEL_ID` | 模型 ID |
| `LOCAL_API_PORT` | 监听端口，默认 `8790` |
| `LOCAL_API_HOST` | 监听地址，默认 `0.0.0.0`（允许局域网访问） |
| `ACCESS_PASSWORD` | 可选。设置后需要输入密码才能用 AI 功能 |

用 GitHub Copilot 席位时，`node scripts/setup-copilot.mjs` 会自动找 token、
验证并写好 `.env`。

## 3. 运行

```bash
pnpm start
```

等价于 `node dist-server/src/server/index.js`。它会打印：

```
Serving the frontend build from /path/to/dist
Local API server listening on http://0.0.0.0:8790
```

健康检查：

```bash
curl http://localhost:8790/api/health   # {"status":"ok"}
```

## 4. 作为系统服务运行（systemd）

`/etc/systemd/system/sketchforge.service`：

```ini
[Unit]
Description=Sketchforge NG
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/sketchforge-ng
ExecStart=/usr/bin/node dist-server/src/server/index.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sketchforge
sudo systemctl status sketchforge
```

## 5. 反向代理（nginx，可选）

如果要用域名或 HTTPS，让 nginx 转发到本机端口即可：

```nginx
server {
    listen 80;
    server_name sketchforge.example.com;

    location / {
        proxy_pass http://127.0.0.1:8790;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE 流式响应不能缓冲，否则 AI 输出会卡住
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
```

`proxy_buffering off` 很重要 —— 开着的话 SSE 会被 nginx 攒着一起发，
前端就看不到流式输出了。

---

# 二、Cloudflare 部署（备选）

## 部署前端（Cloudflare Pages）

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com)
2. 进入 **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
3. 选择 GitHub 仓库 `ai-draw-nexus`
4. 配置构建设置：
   - **Framework preset**：Vite
   - **Build command**：`pnpm run build:pages`
   - **Build output directory**：`dist`
5. 添加环境变量（可选）：
   - `VITE_API_BASE_URL`：Worker 部署后的地址
   - `VITE_DRAWIO_BASE_URL`：draw.io 编辑器的地址。Pages 部署不带自带的
     draw.io 副本（125MB），编辑器从外部加载；不填则用官方 CDN。
6. 点击 **Save and Deploy**

## 部署后端（Cloudflare Workers）

1. 进入 **Workers & Pages** → **Create** → **Workers** → **Connect to Git**
2. 选择同一个 GitHub 仓库
3. 配置构建设置：
   - **Root directory**：`worker`
   - **Build command**：`pnpm install && pnpm run build`（如果有）或留空
4. 点击 **Save and Deploy**
5. 部署后进入 Worker → **Settings** → **Variables and Secrets**
6. 添加以下 Secrets：

| 名称 | 说明 |
|------|------|
| `AI_PROVIDER` | `openai` / `deepseek` / `copilot` / `custom` |
| `AI_BASE_URL` | API 地址（`copilot` 时可留空，后端自动探测） |
| `AI_API_KEY` | API 密钥（`copilot` 时填 GitHub token，如 `gho_xxx`） |
| `AI_MODEL_ID` | 模型 ID（`copilot` 时如 `gpt-6-luna`） |
| `COPILOT_BASE_URL` | 可选，覆盖 Copilot 的 host（企业代理/网关场景） |

用 GitHub Copilot 席位时，本机执行 `node scripts/setup-copilot.mjs --print` 可以直接拿到
对应的 `wrangler pages secret put` 命令。

## 部署后

- 前端地址：`https://ai-draw-nexus.pages.dev`
- Worker 地址：`https://ai-draw-nexus-worker.<账户>.workers.dev`

获取 Worker 地址后，回到 Pages 项目添加环境变量 `VITE_API_BASE_URL`，重新部署即可。

## 自定义域名（可选）

在各自项目的 **Custom domains** 中添加。

---

# 三、本地开发

```bash
pnpm run dev              # Vite + 本地 Express（默认）
pnpm run dev:cloudflare   # Vite + Wrangler（模拟 Cloudflare Pages Functions）
```

`dev:cloudflare` 用的是 wrangler 拉起的 workerd，跑的是真正的
Pages Functions 运行时 —— 改 `functions/api/**` 时用它更接近生产。
平时用默认的 `dev` 即可，它不依赖 wrangler。

---

# 四、内网部署（ecmdevops.magna.global）

当前线上环境：`https://ecmdevops.magna.global/sketchforge/`。

这台机器就是 ecmdevops 的服务器，nginx 的站点配置在
`/etc/nginx/sites-available/jenkins`，应用以 systemd 用户服务运行，
只监听 `127.0.0.1:8790`，外部经 nginx 进来。

```bash
# 1. 构建（前缀是构建期的事：静态文件、路由、API 都带着它）
cd ~/dev/sketchforge-ng
VITE_BASE_PATH=/sketchforge/ pnpm run build

# 2. 后端服务
cp deploy/systemd/sketchforge.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now sketchforge.service

# 3. nginx（改站点配置要 root）
sudo bash deploy/apply-nginx.sh
```

详细说明、排查方式和更新流程见 [`deploy/README.md`](deploy/README.md)。

