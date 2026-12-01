#!/usr/bin/env python3
"""把 /sketchforge/ 的 location 段插入到 ecmdevops.magna.global 的 443 server 块里。

用法：
    python3 nginx-insert.py <站点配置文件> <location 片段文件>

为什么要按花括号配对找 server 块：
    站点配置里有好几个 server 块（443 https、80 跳转、还有 artifactory 等），
    按“文件里最后一个 }”插入会插进 80 端口那个块里 —— 那块只做 301 跳转，
    结果 https 请求永远匹配不到 location，表现为 404。

    所以这里按花括号配对找出每个 server 块，锁定同时包含
    “listen 443” 和 “server_name ecmdevops.magna.global” 的那个，
    再把片段插到它的收尾 } 之前。

重复执行是安全的：会先清掉带标记的旧片段，再插到正确位置。
"""
import re
import sys

BEGIN = "# >>> sketchforge /sketchforge >>>"
END = "# <<< sketchforge /sketchforge <<<"

SERVER_NAME = "ecmdevops.magna.global"


def brace_delta(line):
    """一行对花括号配对的净贡献。注释里的括号不算数。"""
    if line.lstrip().startswith("#"):
        return 0
    code = line.split("#", 1)[0]
    return code.count("{") - code.count("}")


def remove_marked(text):
    """删掉带 BEGIN/END 标记的整块（含插入时带进来的空行）"""
    while BEGIN in text:
        i = text.index(BEGIN)
        j = text.index(END, i) + len(END)
        if text[j:j + 1] == "\n":
            j += 1
        before, after = text[:i], text[j:]
        if before.endswith("\n\n"):
            before = before[:-1]
        if after.startswith("\n"):
            after = after[1:]
        text = before + after
    return text


def find_server_blocks(lines):
    """返回 [(起始行, 结束行), ...]，每个 server 块的行号范围。"""
    blocks = []
    i = 0
    while i < len(lines):
        if re.match(r"\s*server\s*\{", lines[i]):
            depth = 0
            j = i
            while j < len(lines):
                depth += brace_delta(lines[j])
                if depth == 0 and j > i:
                    break
                j += 1
            blocks.append((i, j))
            i = j + 1
        else:
            i += 1
    return blocks


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2

    site_path, snippet_path = sys.argv[1], sys.argv[2]

    with open(site_path, encoding="utf-8") as f:
        text = f.read()
    with open(snippet_path, encoding="utf-8") as f:
        snippet_text = f.read()

    text = remove_marked(text)

    lines = text.splitlines(keepends=True)

    target = None
    for start, end in find_server_blocks(lines):
        body = "".join(lines[start:end + 1])
        if "443" in body and SERVER_NAME in body:
            target = (start, end)
            break

    if target is None:
        print(f"没找到同时包含 listen 443 和 server_name {SERVER_NAME} 的 server 块，"
              f"请检查 {site_path}", file=sys.stderr)
        return 1

    start, end = target
    listen = next((l.strip() for l in lines[start:end + 1] if "listen" in l), "?")
    print(f"目标 server 块：第 {start + 1} - {end + 1} 行（{listen}）")

    block = ["\n", BEGIN + "\n"] + snippet_text.rstrip("\n").splitlines(keepends=True) + [END + "\n", "\n"]
    lines[end:end] = block

    with open(site_path, "w", encoding="utf-8") as f:
        f.writelines(lines)

    print(f"已在第 {end + 1} 行前插入 /sketchforge/ 配置")
    return 0


if __name__ == "__main__":
    sys.exit(main())
