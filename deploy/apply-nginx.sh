#!/usr/bin/env bash
# ============================================================
#  把 sketchforge 挂到 ecmdevops.magna.global/sketchforge/
#
#  用法：sudo bash deploy/apply-nginx.sh
#
#  做四件事：
#    1. 备份现有 nginx 站点配置
#    2. 把 location 段插进 ecmdevops.magna.global 的 443 server 块
#       （用 nginx-insert.py 按花括号配对精确定位，不靠猜）
#    3. nginx -t 校验语法
#    4. reload
#
#  幂等：重复执行会先清掉上次插入的片段，再插到正确位置。
#  校验不通过会自动回滚到备份。
# ============================================================
set -euo pipefail

SITE_FILE="${SITE_FILE:-/etc/nginx/sites-available/jenkins}"
HERE="$(cd "$(dirname "$0")" && pwd)"
SNIPPET="$HERE/nginx/sketchforge-location.conf"
INSERTER="$HERE/nginx-insert.py"

if [[ ! -f "$SITE_FILE" ]]; then
    echo "找不到站点配置：$SITE_FILE" >&2
    exit 1
fi
if [[ ! -f "$SNIPPET" ]]; then
    echo "找不到 location 片段：$SNIPPET" >&2
    exit 1
fi

# nginx -t 以 root 跑返回 0；以普通用户跑会因为写不了 pid/log 返回非 0，
# 但只要输出里有 "syntax is ok" 就说明配置本身没问题
check_syntax() {
    local out
    out="$(nginx -t 2>&1 || true)"
    if echo "$out" | grep -q "syntax is ok"; then
        echo "配置校验通过"
        return 0
    fi
    echo "$out" >&2
    return 1
}

BACKUP="${SITE_FILE}.bak.$(date +%Y%m%d%H%M%S)"
cp "$SITE_FILE" "$BACKUP"
echo "已备份：$BACKUP"

if ! python3 "$INSERTER" "$SITE_FILE" "$SNIPPET"; then
    echo "插入失败，回滚" >&2
    cp "$BACKUP" "$SITE_FILE"
    exit 1
fi

if ! check_syntax; then
    echo "配置校验失败，回滚到 $BACKUP" >&2
    cp "$BACKUP" "$SITE_FILE"
    exit 1
fi

nginx -s reload
echo "nginx 已 reload"

echo
echo "验证："
echo "  应用      https://ecmdevops.magna.global/sketchforge/"
echo "  API 健康  https://ecmdevops.magna.global/sketchforge/api/health"
