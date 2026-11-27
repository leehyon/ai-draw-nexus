# 下一代草图创作工坊

一个 AI 驱动的草图创作平台，用自然语言描述你想要的图表，AI 帮你生成。

基于 Cloudflare Pages 构建，前端 React + 后端 Pages Functions 一体化部署。

## 核心亮点

### 四大绘图引擎

支持三种各具特色的绘图引擎，满足不同场景需求：

- **Mermaid** - 流程图、时序图、类图等，代码驱动，精确可控
- **Excalidraw** - 手绘风格图表，简洁美观，适合头脑风暴
- **PlantUML** - 代码生成设计图，程序员不可或缺的 UML 工具

> **说明：** Draw.io 引擎与 draw.io 本身使用同一套 XML。其校验器会指出具体问题，
> 并在本地修掉机械性错误，draw.io 无法加载的图在进入编辑器之前就已被修正。

### 简约好用的项目管理

- 轻松管理所有图表项目
- 完整的版本历史，随时回退到任意版本
- **所有数据存储在本地**，无需担心隐私问题

### 卓越的绘图体验

- **秒级响应** - 几乎所有绘图都能达到秒级响应，告别漫长等待
- **样式精美** - 特别优化了 Mermaid 的渲染样式，美观度大幅提升
- **智能编辑** - 基于现有图表进行后续编辑，AI 理解上下文
- **空间感知** - 更优秀的布局能力，箭头贯穿元素的情况大幅减少

### 多模态输入

不止于文字描述，还支持：

- **文档可视化** - 上传文档，自动生成可视化图表
  - 支持 `pdf`、`docx`，以及 `txt`、`md`、`json`、`csv`、`py`、`js`、`ts` 等文本文件
  - 一次最多 5 个附件；文档 5MB、图片 10MB、单份文档 150k 字符以内
- **图片复刻** - 上传图片，AI 识别并复刻图表
- **链接解析** - 输入链接，自动解析内容并生成图表
  - 文章页会提取正文并转成 markdown；纯文本 / markdown 文件（raw README、RFC 等）按原文读取
  - 自动识别页面编码，中文站点常见的 GBK / Big5 / Shift-JIS 不会乱码
  - 失败时给出明确原因（找不到、超时、页面太长、PDF 链接请改上传文件等）

## 快速开始

### 方式一：首页快速生成

1. 打开首页
2. 选择绘图引擎（Mermaid / Excalidraw / PlantUML）
3. 输入图表描述，例如："画一个用户登录流程图"
4. 点击生成，AI 自动创建项目并生成图表

### 方式二：项目管理

1. 进入项目列表页
2. 点击"新建项目"
3. 选择引擎并命名
4. 在编辑器中通过对话描述你的需求

## Draw.io 编辑器

Draw.io 引擎的画布是一个内嵌的 draw.io 编辑器。默认从官方 CDN 加载
（`https://embed.diagrams.net`），网络访问不了时画布会一直停在
"Loading Draw.io..."。

**推荐做法是让应用自带一份**：官方发行版被下载到 `public/drawio`，由应用
自己的源站提供，不依赖任何第三方。

```bash
npm run setup:drawio       # 下载到 public/drawio（约 110MB）
```

然后在 `.env` 里指向它：

```env
VITE_DRAWIO_BASE_URL=/drawio/index.html
```

`pnpm run dev` 和 `pnpm run build` 之前会自动执行这一步，已下载好的版本会
直接跳过。也可以指向自建的 draw.io 实例：

```bash
docker run -d -p 8080:8080 jgraph/drawio
# VITE_DRAWIO_BASE_URL=http://localhost:8080
```

注意不要用 `https://app.diagrams.net` 代替：它能访问，但返回的
Content-Security-Policy 带 `frame-ancestors`，不允许被本地页面内嵌，
iframe 会被浏览器拦掉。

### Cloudflare Pages 部署

Pages 部署**不携带**这份副本：它是 125MB 的上游发行版，会占掉上传体积的
大部分。`pnpm run pages:deploy` 会构建出一个不含副本的产物：

```bash
pnpm run pages:deploy      # 产物 13MB，不含 draw.io 副本
```

编辑器改从外部地址加载。没有副本时，路径指向的就是空，所以构建会从环境
变量里取地址，取不到就用官方 CDN：

```bash
VITE_DRAWIO_BASE_URL=https://your-drawio.example.com pnpm run pages:deploy
```

网络访问不了 CDN 时，指向自建实例即可。

在 GitHub 发行版资源不可达的网络里下载时，可以给下载加一个代理：

```bash
DRAWIO_DOWNLOAD_BASE=https://ghproxy.net/https://github.com npm run setup:drawio
```

## 使用技巧

### AI 对话生成

在编辑器右侧的对话面板中，你可以：

- 描述新图表："画一个电商下单流程图"
- 修改现有图表："把支付节点改成红色"
- 添加元素："增加一个库存检查的步骤"

### 手动编辑

- **Excalidraw** - 直接在画布上拖拽、绘制
- **Mermaid** - 可直接编辑代码
- **PlantUML** - 可直接编辑代码

### 版本管理

- 点击工具栏的"历史记录"按钮
- 查看所有历史版本
- 点击任意版本预览
- 点击"恢复"回退到该版本

## 本地开发

### 1. 克隆项目并安装依赖

```bash
git clone https://github.com/leehyon/sketchforge-ng.git
cd sketchforge-ng
pnpm install
```

### 2. 配置环境变量

把 `.env.example` 复制为根目录下的 `.env` 再按需修改：

```bash
cp .env.example .env
```

```env
AI_API_KEY=your-api-key
AI_BASE_URL=https://api.openai.com/v1
AI_PROVIDER=openai
AI_MODEL_ID=gpt-4o-mini
```

> 支持 OpenAI、DeepSeek、GitHub Copilot，以及兼容 OpenAI 或 Anthropic 协议的服务

Vite、Wrangler Pages（本地开发）与本地 Express 后端读的是同一个 `.env`。该文件已被
git 忽略。带 `VITE_` 前缀的变量会被打进前端产物，密钥绝不能加这个前缀。

#### 使用 GitHub Copilot 席位

不需要单独的 LLM API Key —— Copilot 席位（Pro / Pro+ / Business）可以直接作为模型后端。
辅助脚本会在本机找到可用 token、向线上接口验证一次，然后把配置合并进 `.env`：

```bash
node scripts/setup-copilot.mjs
```

脚本依次读取 `GITHUB_COPILOT_TOKEN`、`GITHUB_TOKEN`、`~/.copilot/config.json`、`gh auth token`；
token 不会被打印，也不需要粘贴到聊天窗口里。生成的 `.env` 中相关部分形如：

```env
AI_PROVIDER=copilot
AI_BASE_URL=https://api.business.githubcopilot.com
AI_API_KEY=gho_xxx
AI_MODEL_ID=gpt-6-luna
```

`.env` 里已有的 `VITE_*` 配置会完整保留。

说明：

- **endpoint 是按账号决定的。** 后端会按账号重新探测实际 host，`AI_BASE_URL` 只是一个缓存值；
  需要走企业代理或网关时，用 `COPILOT_BASE_URL` 覆盖。
- **只用 Responses API。** 应用只说这一套协议，所有请求都发到 `/responses`。
  只在 `/chat/completions` 上的模型（`gpt-4.1` / `gpt-4o` / `gemini-*`）用不了，
  请选 `gpt-5` 及更新的模型。
- 生产环境想直接拿到 `wrangler pages secret put` 命令，执行
  `node scripts/setup-copilot.mjs --print`。

### 3. 启动开发服务器

```bash
# 同时启动前端和后端（本地 Express，不依赖 wrangler）
pnpm run dev
# 访问 http://localhost:8787

# 用 Wrangler 模拟 Cloudflare Pages Functions（改 functions/api/** 时用）
pnpm run dev:cloudflare
# 访问 http://localhost:8787

# 或者分别启动：
pnpm run dev:frontend       # 仅 Vite (http://localhost:8787)
pnpm run dev:local-backend  # 仅本地 Express API (http://localhost:8790)
pnpm run dev:backend        # 仅 Wrangler Pages API (http://localhost:8790)
```

**注意**：开发时访问 `http://localhost:8787`。Vite 在 8787 提供前端，并把 `/api` 代理到
8790 的后端。端口被占用时可用环境变量覆盖：
`VITE_PORT=8788 VITE_API_PORT=8791 pnpm run dev`。

**端口分配**：前端 `8787`（Vite）· API `8790`（本地 Express；用
`pnpm run dev:cloudflare` 时则是 Wrangler Pages Function）· 刻意不使用 `5173`。

### 自托管部署

```bash
pnpm run build   # 产出 dist/（前端）和 dist-server/（后端）
pnpm start       # 一个进程同时提供 API 和前端，默认 http://localhost:8790
```

systemd 与 nginx 的配置见 [deploy.md](./deploy.md)。

## Cloudflare Pages 部署

### 1. 构建

```bash
pnpm run build        # TypeScript 检查 + Vite 构建
```

### 2. 配置生产环境密钥

```bash
wrangler pages secret put AI_API_KEY
wrangler pages secret put AI_BASE_URL
wrangler pages secret put AI_PROVIDER
wrangler pages secret put AI_MODEL_ID
```

或在 Cloudflare Pages 控制台中配置环境变量。

### 3. 部署

```bash
pnpm run pages:deploy
```

### 支持的 AI 服务

全应用只用一套协议 —— OpenAI Responses API，所以服务商只需说明地址在哪。
各服务商的地址是固定的，界面里灰色不可改：

| 服务商 | AI_PROVIDER | AI_BASE_URL | 推荐模型 |
|--------|-------------|-------------|----------|
| OpenAI | openai | https://api.openai.com/v1 | gpt-5 |
| DeepSeek | deepseek | https://api.deepseek.com | deepseek-chat |
| GitHub Copilot | copilot | 自动探测 | gpt-5 / gpt-6-luna |
| 自定义 | custom | 你自己的地址 | - |

所有请求都发到 `POST {baseUrl}/responses`，用 `Authorization: Bearer` 认证。
要指向别的端点就选「自定义」。

GitHub Copilot 用的是同一套协议，但地址和凭证按账号发现，所以有单独的
适配器。只在 `/chat/completions` 上的模型（gpt-4o、gpt-4.1、gemini-*）
用不了，请选 gpt-5 及更新的模型。

## 技术栈

- 前端：React 19 + Vite + TypeScript + Tailwind CSS
- 状态管理：Zustand
- 本地存储：Dexie.js (IndexedDB)
- 后端：Cloudflare Pages Functions

## 开源协议

MIT
