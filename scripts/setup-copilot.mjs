#!/usr/bin/env node
/**
 * GitHub Copilot credential helper for sketchforge-ng.
 *
 * Finds a usable GitHub/Copilot token on this machine, verifies it against the
 * live API, and writes the configuration into `.env` (local development)
 * or prints the `wrangler pages secret put` command (production).
 *
 * The token is never printed to stdout and never pasted into a chat window.
 *
 * Usage:
 *   node scripts/setup-copilot.mjs              # write .env
 *   node scripts/setup-copilot.mjs --print      # print the secret commands only
 *   node scripts/setup-copilot.mjs --model gpt-6-luna
 *   node scripts/setup-copilot.mjs --token gho_xxx
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const opt = (name) => {
  const i = args.indexOf(name)
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined
}

const MODEL = opt('--model') || 'gpt-6-luna'
const ONLY_PRINT = flag('--print')
const PROJECT_ROOT = path.resolve(import.meta.dirname, '..')
const ENV_FILE = path.join(PROJECT_ROOT, '.env')

const USER_AGENT = 'GitHubCopilotChat/0.26.7'
const EDITOR_VERSION = 'vscode/1.95.0'
const INTEGRATION_ID = 'vscode-chat'
const DEFAULT_BASE_URL = 'https://api.githubcopilot.com'

/** Masks a token for display: keeps the prefix and the length only. */
function mask(token) {
  return `${token.slice(0, 6)}...(len=${token.length})`
}

/**
 * Reads the Copilot editor/CLI config. The file contains `//` comments, which
 * is invalid JSON, so the comments are stripped before parsing.
 */
function readEditorConfig() {
  const candidates = [
    path.join(os.homedir(), '.copilot', 'config.json'),
    path.join(os.homedir(), '.config', 'github-copilot', 'config.json'),
  ]
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue
      const raw = fs.readFileSync(file, 'utf8')
      const cleaned = raw.replace(/^\s*\/\/.*$/gm, '')
      const config = JSON.parse(cleaned)
      const tokens = config?.copilotTokens || {}
      for (const value of Object.values(tokens)) {
        if (typeof value === 'string' && value) return value
      }
    } catch (err) {
      console.error(`  ! could not read ${file}: ${err.message}`)
    }
  }
  return null
}

/** Falls back to the `gh` CLI's token, if it is installed and authenticated. */
function readGhCliToken() {
  try {
    const token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return token.trim() || null
  } catch {
    return null
  }
}

async function httpJson(url, { headers = {}, method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    // keep the raw text
  }
  return { status: res.status, json, text }
}

/** Asks GitHub which Copilot host this account actually talks to. */
async function discoverBaseUrl(token) {
  const { status, json } = await httpJson('https://api.github.com/copilot_internal/user', {
    headers: { Authorization: `token ${token}`, Accept: 'application/json', 'User-Agent': USER_AGENT },
  })
  if (status !== 200 || !json) return null
  const api = json?.endpoints?.api
  return typeof api === 'string' && api ? api.replace(/\/+$/, '') : null
}

/**
 * Exchanges a GitHub token for a short-lived Copilot session token.
 * Returns null when the seat does not allow the exchange (business seats
 * answer 403), in which case the raw token is used as a bearer token.
 */
async function exchangeToken(token) {
  const { status, json } = await httpJson('https://api.github.com/copilot_internal/v2/token', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT },
  })
  if (status !== 200 || !json?.token) return null
  const expiresAt = typeof json.expires_at === 'number' ? json.expires_at : null
  return { token: json.token, expiresAt }
}

/** Lists the models the seat can reach, and which endpoint family serves each. */
async function listModels(baseUrl, token) {
  const { status, json } = await httpJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
      'Editor-Version': EDITOR_VERSION,
      'Copilot-Integration-Id': INTEGRATION_ID,
    },
  })
  if (status !== 200 || !json?.data) return []
  return json.data
    .filter((m) => m?.id)
    .map((m) => ({
      id: m.id,
      endpoints: Array.isArray(m.supported_endpoints) ? m.supported_endpoints : [],
      enabled: m?.policy?.state === 'enabled',
    }))
}

async function main() {
  console.log('='.repeat(74))
  console.log('GitHub Copilot credential setup for sketchforge-ng')
  console.log('='.repeat(74))

  const explicit = opt('--token')
  const source = explicit || process.env.GITHUB_COPILOT_TOKEN || process.env.GITHUB_TOKEN || readEditorConfig() || readGhCliToken()

  if (!source) {
    console.error('\nNo token found.\n')
    console.error('Looked in: GITHUB_COPILOT_TOKEN, GITHUB_TOKEN, ~/.copilot/config.json, ~/.config/github-copilot/config.json, `gh auth token`.')
    console.error('\nPass one explicitly if you have it:')
    console.error('  node scripts/setup-copilot.mjs --token <your-token>')
    process.exitCode = 1
    return
  }

  console.log(`\ntoken  : ${mask(source)}`)

  const exchanged = await exchangeToken(source)
  const token = exchanged?.token || source
  const authNote = exchanged
    ? `exchanged for a session token (expires ${exchanged.expiresAt ? new Date(exchanged.expiresAt * 1000).toISOString() : 'unknown'})`
    : 'exchange unavailable — using the raw token as a bearer token'
  console.log(`auth   : ${authNote}`)

  const baseUrl = (await discoverBaseUrl(source)) || DEFAULT_BASE_URL
  console.log(`host   : ${baseUrl}`)

  const models = await listModels(baseUrl, token)
  if (models.length) {
    const enabled = models.filter((m) => m.enabled)
    console.log(`\nmodels: ${enabled.length} enabled of ${models.length}`)
    for (const m of enabled.sort((a, b) => a.id.localeCompare(b.id))) {
      // The app speaks only the Responses API, so a model served by
      // /chat/completions cannot be used.
      const usable = m.endpoints.includes('/responses')
      console.log(`  ${m.id.padEnd(28)} ${usable ? 'responses' : '(chat/completions only — not usable)'}`)
    }
    if (!models.some((m) => m.id === MODEL)) {
      console.log(`\n! model "${MODEL}" is not in the enabled list — pick one of the ids above.`)
    }
  } else {
    console.log('\nmodels: (could not be listed)')
  }

  if (ONLY_PRINT) {
    console.log('\nProduction (Cloudflare Pages):')
    console.log(`  wrangler pages secret put AI_PROVIDER   # copilot`)
    console.log(`  wrangler pages secret put AI_API_KEY    # ${mask(source)}`)
    console.log(`  wrangler pages secret put AI_MODEL_ID   # ${MODEL}`)
    console.log(`  wrangler pages secret put AI_BASE_URL   # ${baseUrl}`)
    console.log('\n(AI_BASE_URL is optional — the backend re-detects the host per account.)')
    return
  }

  // Merge into the existing .env so that frontend settings (VITE_* vars) and
  // any unrelated local configuration survive. Only the AI_* keys are touched.
  const copilotConfig = {
    AI_PROVIDER: 'copilot',
    AI_BASE_URL: baseUrl,
    AI_API_KEY: source,
    AI_MODEL_ID: MODEL,
  }

  const existing = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : ''
  const lines = existing.split(/\r?\n/)
  const seen = new Set()

  const merged = lines.map((line) => {
    const match = line.match(/^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*=/)
    if (!match) return line
    const key = match[2]
    if (!(key in copilotConfig)) return line
    seen.add(key)
    return `${match[1]}${key}=${copilotConfig[key]}`
  })

  // Append any key that was not present yet.
  for (const [key, value] of Object.entries(copilotConfig)) {
    if (!seen.has(key)) merged.push(`${key}=${value}`)
  }

  const contents = [
    '# Copilot configuration — generated by scripts/setup-copilot.mjs',
    ...merged.filter((line) => line !== ''),
    '',
  ].join('\n')

  fs.writeFileSync(ENV_FILE, contents, { mode: 0o600 })
  console.log(`\nWrote ${ENV_FILE} (mode 600, git-ignored).`)
  console.log('Start the app with: pnpm run dev')
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
