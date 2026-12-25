// Takes the store screenshots from the real app, at the exact pixel sizes the
// stores accept, and cuts the Google Play feature graphic.
//
//   npm run build && node scripts/store-shots.mjs
//
// Serves dist/ itself and drives a private, headless Chrome over the DevTools
// protocol (no dependencies). Positions come from games the AI really played.
// Writes store/screenshots/{ios-6.9,android}/ and store/feature-graphic.png
// (the latter needs ffmpeg). Set CHROME to use another browser binary.
import { execFileSync, spawn } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createHttp } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { createServer } from 'vite'

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const TARGETS = [
  // App Store 6.9": 1320x2868. The insets stand in for the Dynamic Island and home bar.
  { dir: 'store/screenshots/ios-6.9', width: 440, height: 956, scale: 3 },
  // Google Play 9:16: 1080x1920
  { dir: 'store/screenshots/android', width: 450, height: 800, scale: 2.4 },
]
const SAVE_KEY = 'moonlit-garden:save:v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// --- positions -----------------------------------------------------------------
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { engine } = await vite.ssrLoadModule('/src/engine/index.ts')
const { chooseAction } = await vite.ssrLoadModule('/src/ai/index.ts')
const { CARDS, NOBLES } = await vite.ssrLoadModule('/src/data/index.ts')

const NAMES = ['나', '진주', '호박']
function playOut(seed, count) {
  const players = NAMES.slice(0, count).map((name) => ({ name, kind: 'ai', difficulty: 'normal' }))
  let s = engine.createGame({ players, seed, cards: CARDS, nobles: NOBLES })
  const history = [s]
  for (let i = 0; i < 600 && s.phase !== 'gameOver'; i++) {
    s = engine.applyAction(s, chooseAction(s, 'normal'))
    history.push(s)
  }
  return history
}
const seatMe = (s) => ({ ...s, players: s.players.map((p, i) => (i === 0 ? { ...p, kind: 'human', difficulty: undefined } : p)) })

/** My move, well into the game, with gems to take and a good card to buy. */
function findMidgame() {
  for (let seed = 1; seed < 60; seed++) {
    for (const s of playOut(seed, 3)) {
      if (s.currentPlayer !== 0 || s.phase !== 'action' || s.finalRound) continue
      const score = engine.getScore(s.players[0])
      const buys = engine.getLegalActions(s).filter((a) => a.type === 'buy')
      const board = Object.values(s.board).flat().filter(Boolean)
      const best = buys.map((a) => board.find((c) => c.id === a.cardId)).filter((c) => c && c.points >= 2)
      const colors = ['white', 'blue', 'green', 'red', 'black'].filter((c) => s.bank[c] > 0)
      if (score >= 6 && score <= 11 && best.length && colors.length >= 4 && s.nobles.length >= 2) {
        return { state: seatMe(s), card: best.sort((a, b) => b.points - a.points)[0] }
      }
    }
  }
  throw new Error('no midgame position found')
}
/** One AI move before a two-player game that I win. */
function findWin() {
  for (let seed = 1; seed < 200; seed++) {
    const h = playOut(seed, 2)
    const end = h.at(-1)
    const before = h.at(-2)
    if (end.phase === 'gameOver' && end.winners?.length === 1 && end.winners[0] === 0 && before.currentPlayer === 1) return seatMe(before)
  }
  throw new Error('no won game found')
}
const mid = findMidgame()
const win = findWin()
await vite.close()

// --- static server -------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const http = createHttp((req, res) => {
  const path = join('dist', normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  const file = path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path
  if (!existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((r) => http.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${http.address().port}/`

// --- browser -------------------------------------------------------------------
async function withBrowser(fn) {
  const profile = mkdtempSync(join(tmpdir(), 'store-shots-'))
  const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', 'about:blank'])
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let log = ''
      child.stderr.on('data', (d) => {
        log += d
        const m = log.match(/DevTools listening on (ws:\S+)/)
        if (m) resolve(m[1])
      })
      child.on('exit', () => reject(new Error(`Chrome exited: ${log}`)))
    })
    const targets = await (await fetch(`http://${new URL(wsUrl).host}/json`)).json()
    const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
    await new Promise((r) => ws.addEventListener('open', r))
    let id = 0
    const pending = new Map()
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data)
      const p = pending.get(m.id)
      if (!p) return
      pending.delete(m.id)
      if (m.error) p.reject(new Error(m.error.message))
      else p.resolve(m.result)
    })
    const cdp = (method, params = {}) =>
      new Promise((resolve, reject) => {
        pending.set(++id, { resolve, reject })
        ws.send(JSON.stringify({ id, method, params }))
      })
    await fn(cdp)
    await cdp('Browser.close').catch(() => {})
    ws.close()
  } finally {
    await sleep(800)
    child.kill()
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
    } catch {
      // a leftover temp profile is harmless
    }
  }
}

async function shoot(target) {
  mkdirSync(target.dir, { recursive: true })
  await withBrowser(async (cdp) => {
    await cdp('Page.enable')
    await cdp('Runtime.enable')
    await cdp('Emulation.setDeviceMetricsOverride', { width: target.width, height: target.height, deviceScaleFactor: target.scale, mobile: true })
    if (target.dir.includes('ios')) await cdp('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } })

    const js = async (expression) => {
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error')
      return r.result.value
    }
    const until = async (what, expression, ms = 15000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await js(expression)) return
      throw new Error(`timed out waiting for ${what}`)
    }
    const open = async (state) => {
      await cdp('Page.navigate', { url: `${BASE}privacy.html` }) // same origin, app not running
      await sleep(300)
      const save = state ? JSON.stringify({ version: 1, savedAt: Date.now(), state }) : null
      await js(`localStorage.clear(); localStorage.setItem('moonlit-garden:prefs:v1', JSON.stringify({ name: '나' })); ${save ? `localStorage.setItem(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(save)})` : ''}`)
      await cdp('Page.navigate', { url: `${BASE}index.html` })
      await until('home', `!!document.querySelector('.home-menu')`)
      await js(`document.fonts.ready.then(() => true)`)
      await sleep(1200)
    }
    const click = async (text, sel = 'button') => {
      const ok = await js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => (e.textContent + (e.getAttribute('aria-label') ?? '')).includes(${JSON.stringify(text)})); b?.click(); return !!b })()`)
      if (!ok) throw new Error(`nothing to click: ${text}`)
      await sleep(900)
    }
    const shot = async (name) => {
      await js(`Promise.all([...document.images].map((i) => i.complete || new Promise((r) => (i.onload = i.onerror = r)))).then(() => true)`)
      const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 93 })
      writeFileSync(join(target.dir, `${name}.jpg`), Buffer.from(data, 'base64'))
      console.log(`${target.dir}/${name}.jpg`)
    }

    await open(null)
    await shot('1-home')
    await click('혼자 하기')
    await shot('6-ai')

    await open(mid.state)
    await click('이어하기')
    await sleep(1200)
    await js(`(() => { const t = [...document.querySelectorAll('.bank button')].filter((b) => !b.disabled); for (const b of t.slice(0, 2)) b.click() })()`)
    await sleep(700)
    await shot('2-table')

    await open(mid.state)
    await click('이어하기')
    await sleep(1000)
    const place = Object.entries(mid.state.board).flatMap(([tier, row]) => row.map((c, i) => ({ tier, i, id: c?.id }))).find((p) => p.id === mid.card.id)
    // rows are drawn from tier 3 down to tier 1, four cards each
    await js(`document.querySelectorAll('.board .slot')[${(3 - Number(place.tier)) * 4 + place.i}].querySelector('button').click()`)
    await sleep(1000)
    await shot('3-card')

    await open(mid.state)
    await click('이어하기')
    await sleep(800)
    await js(`document.querySelector('.guests button').click()`)
    await sleep(1000)
    await shot('4-noble')

    await open(win)
    await click('이어하기')
    await until('the result', `!!document.querySelector('.gameover')`, 20000)
    await sleep(2500)
    await shot('5-win')
  })
}

try {
  await Promise.all(TARGETS.map(shoot))
} finally {
  http.close()
}
try {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'public/art/home/keyart.webp', '-vf', "crop=iw:iw*500/1024:0:(ih-oh)*0.40,scale=1024:500:flags=lanczos", '-pix_fmt', 'rgb24', 'store/feature-graphic.png'])
  console.log('store/feature-graphic.png')
} catch (e) {
  console.warn('feature graphic skipped (ffmpeg):', e.message)
}
process.exit(0)
