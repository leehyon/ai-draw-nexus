# 内网部署（ecmdevops.magna.global）

把 sketchforge 挂到 `https://ecmdevops.magna.global/sketchforge/`。

这台机器就是 ecmdevops 的服务器（`10.228.36.184`），nginx 的站点配置在
`/etc/nginx/sites-available/jenkins`。部署分三步：

```
浏览器 https://ecmdevops.magna.global/sketchforge/
   │
   ▼
nginx (443)
   location = /sketchforge  → 301 /sketchforge/
   location /sketchforge/   → http://127.0.0.1:8790/   (前端 + /api)
   │
   ▼
Node 进程（systemd 用户服务 sketchforge.service）
   ├── /            → dist/ 静态文件（SPA 回退到 index.html）
   └── /api/*       → AI、链接解析、图校验
```

`proxy_pass` 末尾的斜杠很关键：转发时它把 `/sketchforge` 前缀去掉，后端收到的
就是 `/`、`/assets/...` 和 `/api/...`；前端再靠构建时的 `BASE_URL` 把前缀补回
页面里。两边说的是同一件事，所以构建的 base 和 nginx 的 location 必须一致。

## 1. 构建

前缀是构建期的事，静态文件和路由都带着它：

```bash
cd ~/dev/sketchforge-ng
VITE_BASE_PATH=/sketchforge/ pnpm run build
```

产物：

| 产物 | 内容 |
|------|------|
| `dist/` | 前端静态文件（含自带的 draw.io 副本，约 125MB） |
| `dist-server/` | 编译后的后端 |

## 2. 后端服务

systemd 用户服务（不需要 root）：

```bash
cp deploy/systemd/sketchforge.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now sketchforge.service
systemctl --user status sketchforge.service
curl http://127.0.0.1:8790/api/health     # {"status":"ok"}
```

服务只监听 `127.0.0.1:8790`：外部一律经 nginx 进来。密钥从工作目录下的 `.env`
读（`.env` 不进仓库）。

## 3. nginx

改站点配置要 root：

```bash
cd ~/dev/sketchforge-ng
sudo bash deploy/apply-nginx.sh
```

脚本会备份站点配置，把 `deploy/nginx/sketchforge-location.conf` 插进 443 那个
server 块（按花括号配对定位，不靠猜），`nginx -t` 校验，再 reload。校验不过会
自动回滚。重复执行是安全的：先清掉上次插入的片段，再插一次。

## 更新已有部署

只需要重新构建、重启服务；nginx 那一段已经在了：

```bash
cd ~/dev/sketchforge-ng
VITE_BASE_PATH=/sketchforge/ pnpm run build
systemctl --user restart sketchforge.service
```

## 排查

| 现象 | 看哪里 |
|------|--------|
| 页面空白、控制台报路由不匹配 | 构建时有没有带 `VITE_BASE_PATH=/sketchforge/` |
| 静态文件 404 | nginx 的 `proxy_pass` 末尾有没有斜杠 |
| 报 "Failed to fetch dynamically imported module" | 浏览器还拿着上一版的页面。刷新一下（页面的 Cache-Control 是 no-cache，刷新就会拿到新版本的文件名） |
| AI 回答不是一段一段出来的 | nginx 的 `proxy_buffering off` 有没有生效 |
| 画布一直停在 Loading | 自带的 draw.io 副本在不在 `dist/drawio`；`VITE_DRAWIO_BASE_URL` 是不是被改成了外部地址 |
| 服务起不来 | `logs/sketchforge.stderr.log` |

nginx 的错误日志：`/var/log/nginx/error.log`。
