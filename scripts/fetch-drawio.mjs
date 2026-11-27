#!/usr/bin/env node
/**
 * Brings the draw.io web app into public/drawio.
 *
 * The editor is loaded in an iframe from somewhere. The usual somewhere is
 * the official CDN (https://embed.diagrams.net) — but a network that cannot
 * reach it leaves the canvas empty, and the canvas is the product.
 *
 * So the editor is served by the app itself: the release is downloaded once
 * into public/drawio, and the app hands it out from its own origin. No third
 * party is in the loop, and it works on every network.
 *
 * The app points at the bundled copy with VITE_DRAWIO_BASE_URL=/drawio.
 * When that variable names an *external* draw.io, the download is skipped —
 * that setup does not need the bundled copy.
 *
 * The download itself goes through a proxy on networks where GitHub's
 * release assets are not reachable:
 *
 *   DRAWIO_DOWNLOAD_BASE=https://ghproxy.net/https://github.com \
 *     node scripts/fetch-drawio.mjs
 */
import fs from "node:fs"
import path from "node:path"
import { readDrawioVersion, readZipEntries, sha256 } from "./drawio-zip.mjs"

const DEST = path.join(process.cwd(), "public", "drawio")
const STAMP = path.join(DEST, ".version")

/** The parts of the archive that belong to the Java server, not the web app. */
const SERVER_ONLY = ["WEB-INF/", "META-INF/"]

function log(message) {
    console.log(`[fetch-drawio] ${message}`)
}

/**
 * The value of a variable in .env, without the quotes around it.
 *
 * The app's own .env is read here: the script runs before the dev server
 * starts, so nothing else has read it yet.
 */
function readEnvValue(name) {
    const file = path.join(process.cwd(), ".env")
    let text
    try {
        text = fs.readFileSync(file, "utf8")
    } catch {
        return undefined
    }
    for (const line of text.split("\n")) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
        if (!match || match[1] !== name) continue
        return match[2].trim().replace(/^["']|["']$/g, "")
    }
    return undefined
}

function readStamp() {
    try {
        return fs.readFileSync(STAMP, "utf8").trim()
    } catch {
        return null
    }
}

/**
 * Where the release is downloaded from.
 *
 * The pinned URL is the official one. A proxy in front of it is used when
 * the network needs it.
 */
function downloadUrl(pinnedUrl) {
    const full = process.env.DRAWIO_DOWNLOAD_URL?.trim()
    if (full) return full

    const base = process.env.DRAWIO_DOWNLOAD_BASE?.trim()
    if (!base) return pinnedUrl

    // The base stands in for the origin of the pinned URL.
    const url = new URL(pinnedUrl)
    return `${base.replace(/\/+$/, "")}${url.pathname}`
}

async function main() {
    const { version: DRAWIO_VERSION, sha256: DRAWIO_SHA256, downloadUrl: PINNED_URL } =
        readDrawioVersion()

    // An external draw.io needs no bundled copy.
    const configured = (process.env.VITE_DRAWIO_BASE_URL || readEnvValue("VITE_DRAWIO_BASE_URL") || "").trim()
    if (/^https?:\/\//i.test(configured)) {
        log(`VITE_DRAWIO_BASE_URL names an external draw.io (${configured}), skipping the bundled copy`)
        return
    }

    if (readStamp() === DRAWIO_VERSION) {
        log(`draw.io ${DRAWIO_VERSION} is already installed`)
        return
    }

    const url = downloadUrl(PINNED_URL)
    log(`Downloading draw.io ${DRAWIO_VERSION} from ${url} ...`)

    let buf
    try {
        const res = await fetch(url)
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
        buf = Buffer.from(await res.arrayBuffer())

        // The copy runs on the app's own origin: it must be the real release.
        const actual = sha256(buf)
        if (actual !== DRAWIO_SHA256) {
            throw new Error(`draw.war checksum mismatch (got ${actual})`)
        }
    } catch (error) {
        if (fs.existsSync(path.join(DEST, "index.html"))) {
            log(`Download failed (${error.message}); keeping the existing copy`)
            return
        }
        console.error(
            `[fetch-drawio] Download failed: ${error.message}\n` +
                "The canvas needs draw.io. Check the network, or point " +
                "VITE_DRAWIO_BASE_URL at an external draw.io.",
        )
        process.exit(1)
    }

    // Unpack next to the target, then swap it in.
    const tmp = `${DEST}.tmp-${process.pid}`
    fs.rmSync(tmp, { recursive: true, force: true })

    let files = 0
    for (const { name, data } of readZipEntries(buf)) {
        if (SERVER_ONLY.some((prefix) => name.startsWith(prefix))) continue

        const target = path.join(tmp, name)
        if (!target.startsWith(tmp + path.sep)) {
            throw new Error(`Unsafe path in archive: ${name}`)
        }
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, data)
        files++
    }
    fs.writeFileSync(path.join(tmp, ".version"), `${DRAWIO_VERSION}\n`)

    fs.rmSync(DEST, { recursive: true, force: true })
    fs.renameSync(tmp, DEST)
    log(`Installed ${files} files into public/drawio`)
}

main().catch((error) => {
    console.error(`[fetch-drawio] ${error.stack || error}`)
    process.exit(1)
})
