# 下一代草图创作工坊

一个 AI 驱动的草图创作平台，用自然语言描述你想要的图表，AI 帮你生成。

基于 Cloudflare Pages 构建，前端 React + 后端 Pages Functions 一体化部署。

## 核心亮点

### 四大绘图引擎

支持三种各具特色的绘图引擎，满足不同场景需求：

- **Mermaid** - 流程图、时序图、类图等，代码驱动，精确可控
- **Excalidraw** - 手绘风格图表，简洁美观，适合头脑风暴
- **PlantUML** - 代码生成设计图，程序员不可或缺的 UML 工具

> **说明：** Draw.io 引擎目前在前端暂时下线。已创建的 Draw.io 项目仍可正常打开和渲染。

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
- **图片复刻** - 上传图片，AI 识别并复刻图表
- **链接解析** - 输入链接，自动解析内容并生成图表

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

> 支持 OpenAI、DeepSeek、Kimi、GitHub Copilot，以及兼容 OpenAI 或 Anthropic 协议的服务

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
- **模型分属两个 endpoint 家族。** `gpt-4.1` / `gpt-4o` / `gemini-*` 走 `/chat/completions`；
  `gpt-6-*` / `gpt-5.6-*` / `grok-*` 走 `/responses`。后端依据账号的模型列表自动判断归属，
  所以只要模型在列表里就能用。
- 生产环境想直接拿到 `wrangler pages secret put` 命令，执行
  `node scripts/setup-copilot.mjs --print`。

### 3. 启动开发服务器

```bash
# 同时启动前端和后端 Wrangler Pages
pnpm run dev
# 访问 http://localhost:8787

# 本地同时启动
pnpm run dev:local
# 访问 http://localhost:8787

# 或者分别启动：
pnpm run dev:frontend   # 仅 Vite (http://localhost:8787)
pnpm run dev:backend    # 仅 Wrangler Pages API (http://localhost:8790)
```

**注意**：开发时访问 `http://localhost:8787`。Vite 在 8787 提供前端，并把 `/api` 代理到
8790 的后端。端口被占用时可用环境变量覆盖：
`VITE_PORT=8788 VITE_API_PORT=8791 pnpm run dev`。

**端口分配**：前端 `8787`（Vite）· API `8790`（Wrangler Pages Function；用
`pnpm run dev:local` 时则是本地 Express 服务）· 刻意不使用 `5173`。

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

协议格式由 `AI_API_FORMAT` 决定：

| 接口格式 | AI_API_FORMAT | 请求 | 认证头 |
|----------|---------------|------|--------|
| OpenAI 兼容 | openai（默认） | `POST {baseUrl}/chat/completions` | `Authorization: Bearer` |
| Anthropic 兼容 | anthropic | `POST {baseUrl}/messages` | `x-api-key` |

| 服务商 | AI_PROVIDER | AI_BASE_URL | 推荐模型 |
|--------|-------------|-------------|----------|
| OpenAI | openai | https://api.openai.com/v1 | gpt-5 |
| Anthropic | openai | https://api.anthropic.com/v1 | claude-sonnet-4-5 |
| DeepSeek | openai | https://api.deepseek.com/v1 | deepseek-chat |
| Kimi (Moonshot) | openai | https://api.moonshot.cn/v1 | kimi-k2-0905-preview |
| GitHub Copilot | copilot | 自动探测 | gpt-4.1 / gpt-6-luna |

不少服务商同时提供两种协议。DeepSeek 的 `https://api.deepseek.com/anthropic/v1`
和 Kimi 的 `https://api.moonshot.cn/anthropic/v1` 都使用 Anthropic 协议。在
「用户信息」页先选 API 类型，再选接口格式，地址和模型会自动填好。

GitHub Copilot 使用自有协议，`AI_API_FORMAT` 对它不生效。

## 技术栈

- 前端：React 19 + Vite + TypeScript + Tailwind CSS
- 状态管理：Zustand
- 本地存储：Dexie.js (IndexedDB)
- 后端：Cloudflare Pages Functions

## 开源协议

MIT
