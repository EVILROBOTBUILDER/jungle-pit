// Jungle Pit - an original-code side-scrolling jungle treasure platformer.
// All maps, pixels, names and sounds are generated here; no external assets.

const W = 960
const H = 540
const T = 32
const MAP_W = 240
const MAP_H = 17
const SURFACE_Y = 10
const UNDER_Y = 14
const UNDER_FLOOR = 15
const BEST_KEY = 'junglepit-best'
const GRAVITY = 1080
const MAX_FALL = 540

type Mode = 'title' | 'playing' | 'paused' | 'over'
type TreasureKind = 'bag' | 'gold' | 'silver' | 'diamond'
type EnemyKind = 'scorpion' | 'cobra' | 'log'
type Treasure = { x: number; y: number; kind: TreasureKind; taken: boolean; bob: number }
type Enemy = { x: number; y: number; homeX: number; w: number; h: number; kind: EnemyKind; vx: number; cool: number; underground: boolean }
type Vine = { x: number; y: number; len: number }
type Fire = { x: number; y: number; w: number; h: number }
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
type Shot = { x: number; y: number; vx: number; life: number }
type VineGrip = { x: number; y: number; rope: number; angle: number; spin: number }
type Player = {
  x: number; y: number; w: number; h: number; vx: number; vy: number
  onGround: boolean; climb: boolean; vine: VineGrip | null; face: number
  invuln: number; safeX: number; safeY: number; walk: number
}

// Three tile-map layers: surface silhouette, underground passages, object spawn map.
const SURFACE_CHUNKS = [
  '...........hhh......',
  '......pp............',
  '....................',
  '....vvvvvv..........',
  '....................',
  '......h.............',
  '....pp..............',
  '....................',
  '...vvvvvvv..........',
  '....................',
  '......h.............',
  '..................h.',
]
const UNDER_CHUNKS = [
  'dd.tttttttttttttttt.',
  'ddtttttttttttttttttt',
  '..tttttttttttttttttt',
  '..ddtttttdtttttttttt',
  '..tttttttttttttttttt',
  '..tttttttttttttttttt',
  '..ddtttttttttttttttt',
  '..tttttttttttttttttt',
  '.ddttttttddttttttttt',
  '..tttttttttttttttttt',
  '..ttttttttttttttttd.',
  '....tttttttttttttttd',
]
const OBJECT_CHUNKS = [
  'g..b....s....g..c...',
  'g........b....c...s.',
  '..c....d..l...g..n..',
  '..........g....s....',
  'b...c....s....g..d..',
  '...n.....b....c..g..',
  '..g......b....c..s..',
  '..c....d..l..n...b..',
  '..........d....g....',
  'g...c....s.l..b..n..',
  '..d.....c....s..g...',
  's...g....d....b...i.',
]
const UNDER_OBJECT_CHUNKS = [
  '..b.....c....d......',
  '....d.....b....c....',
  '..g....d.....s......',
  '......b....c....d...',
  '...c....g..l.b..d...',
  '..d.....s....c....g.',
  '....b....n....d.....',
  '..g.....c....s..b...',
  '......d....b....c...',
  '..s.....d..l.g..n...',
  '...b....c....d..s...',
  '....g....b....d.....',
]
const SURFACE = SURFACE_CHUNKS.join('')
const UNDER = UNDER_CHUNKS.join('')
const OBJECTS = OBJECT_CHUNKS.join('')
const UNDER_OBJECTS = UNDER_OBJECT_CHUNKS.join('')

const THEMES = [
  { sky: '#0b3024', haze: '#1d5438', far: '#153f2e', dirt: '#75482c', dark: '#4d2f20', grass: '#69bd68', accent: '#ffd45e', cave: '#152016' },
  { sky: '#251d3a', haze: '#4b3b62', far: '#332847', dirt: '#6c3d46', dark: '#432735', grass: '#a36eb0', accent: '#ffc7ef', cave: '#1b1629' },
  { sky: '#3a2310', haze: '#74401d', far: '#542f16', dirt: '#8a5225', dark: '#573318', grass: '#d59a43', accent: '#ffe08a', cave: '#281a10' },
  { sky: '#0d2938', haze: '#1c5870', far: '#123f52', dirt: '#48606a', dark: '#2e414a', grass: '#6fd5d2', accent: '#a9f5ff', cave: '#101e25' },
]
const TREASURE_POINTS: Record<TreasureKind, number> = { bag: 80, gold: 100, silver: 200, diamond: 500 }
const TREASURE_COLORS: Record<TreasureKind, string> = { bag: '#d9a35b', gold: '#ffd45e', silver: '#d7e6ef', diamond: '#7de7ff' }

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`Missing element: ${id}`)
  return node as T
}

const canvas = el<HTMLCanvasElement>('game-canvas')
const maybeCtx = canvas.getContext('2d')
if (!maybeCtx) throw new Error('Canvas 2D unavailable')
const ctx: CanvasRenderingContext2D = maybeCtx
ctx.imageSmoothingEnabled = false

const hud = el<HTMLDivElement>('hud')
const hudScore = el<HTMLSpanElement>('hud-score')
const hudRound = el<HTMLSpanElement>('hud-round')
const hudTime = el<HTMLSpanElement>('hud-time')
const hudBest = el<HTMLSpanElement>('hud-best')
const hudLives = el<HTMLDivElement>('hud-lives')
const titleScreen = el<HTMLElement>('screen-title')
const howScreen = el<HTMLElement>('screen-how')
const overScreen = el<HTMLElement>('screen-over')
const pauseScreen = el<HTMLElement>('screen-pause')
const banner = el<HTMLDivElement>('banner')
const bannerTitle = el<HTMLHeadingElement>('banner-title')
const bannerSub = el<HTMLParagraphElement>('banner-sub')
const finalScore = el<HTMLSpanElement>('final-score')
const finalRound = el<HTMLSpanElement>('final-round')
const finalBest = el<HTMLSpanElement>('final-best')
const muteBtn = el<HTMLButtonElement>('btn-mute')
const touchPad = el<HTMLDivElement>('touch-pad')
const touchJump = el<HTMLButtonElement>('touch-jump')
const touchHint = el<HTMLDivElement>('touch-hint')

class Synth {
  context: AudioContext | null = null
  master: GainNode | null = null
  noise: AudioBuffer | null = null
  muted = false
  stepPhase = 0

  unlock(): void {
    if (!this.context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      this.context = new Ctor()
      this.master = this.context.createGain()
      this.master.gain.value = this.muted ? 0 : 0.42
      this.master.connect(this.context.destination)
      const len = Math.floor(this.context.sampleRate * 0.4)
      this.noise = this.context.createBuffer(1, len, this.context.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.context.state === 'suspended') void this.context.resume()
  }

  setMuted(value: boolean): void {
    this.muted = value
    if (this.master && this.context) this.master.gain.setTargetAtTime(value ? 0 : 0.42, this.context.currentTime, 0.02)
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0): void {
    if (!this.context || !this.master || this.muted) return
    const t = this.context.currentTime + delay
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur)
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  private hiss(dur: number, vol: number, freq: number): void {
    if (!this.context || !this.master || !this.noise || this.muted) return
    const t = this.context.currentTime
    const src = this.context.createBufferSource()
    const filter = this.context.createBiquadFilter()
    const gain = this.context.createGain()
    src.buffer = this.noise
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 0.8
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    src.connect(filter).connect(gain).connect(this.master)
    src.start(t)
    src.stop(t + dur)
  }

  step(): void {
    this.stepPhase++
    this.hiss(0.05, this.stepPhase % 2 ? 0.09 : 0.06, this.stepPhase % 2 ? 260 : 190)
  }
  jump(): void { this.tone(250, 0.16, 'square', 0.16, 520) }
  swing(): void { this.hiss(0.28, 0.15, 620); this.tone(180, 0.25, 'sine', 0.09, 320) }
  hurt(): void { this.tone(330, 0.5, 'sawtooth', 0.2, 70); this.hiss(0.35, 0.12, 220) }
  pickup(kind: TreasureKind): void {
    const base = kind === 'diamond' ? 720 : kind === 'silver' ? 610 : kind === 'gold' ? 540 : 470
    this.tone(base, 0.11, 'triangle', 0.16)
    this.tone(base * 1.25, 0.12, 'triangle', 0.14, 0, 0.07)
    this.tone(base * 1.5, 0.18, 'triangle', 0.13, 0, 0.14)
  }
  idol(): void {
    ;[392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, 0.36, 'square', 0.13, 0, i * 0.1))
  }
}

const synth = new Synth()
const top = new Int8Array(MAP_W)
const ladder = new Uint8Array(MAP_W)
for (let x = 0; x < MAP_W; x++) {
  const c = SURFACE[x]
  top[x] = c === 'h' ? SURFACE_Y - 1 : c === 'l' ? SURFACE_Y + 1 : c === '.' ? SURFACE_Y : -1
  ladder[x] = UNDER[x] === 'd' ? 1 : 0
}

function solidAt(tx: number, ty: number): boolean {
  if (tx < 0 || tx >= MAP_W || ty >= MAP_H) return true
  if (ty < 0) return false
  const u = UNDER[tx]
  if (ty >= UNDER_FLOOR) return true
  if (ty === UNDER_Y) return u !== 't' && u !== 'd'
  if (ty === UNDER_Y - 1) return ladder[tx] !== 1
  if (ty === SURFACE_Y + 2) return ladder[tx] !== 1 && top[tx] >= 0
  return top[tx] >= 0 && ty >= top[tx]
}

function treasureKind(c: string): TreasureKind | null {
  if (c === 'b') return 'bag'
  if (c === 'g') return 'gold'
  if (c === 's') return 'silver'
  if (c === 'd') return 'diamond'
  return null
}

function enemyKind(c: string): EnemyKind | null {
  if (c === 'c') return 'scorpion'
  if (c === 'n') return 'cobra'
  if (c === 'l') return 'log'
  return null
}

const treasures: Treasure[] = []
const enemies: Enemy[] = []
const vines: Vine[] = []
const fires: Fire[] = []
let idol = { x: 0, y: 0, w: 30, h: 44 }

function buildObjects(): void {
  treasures.length = 0
  enemies.length = 0
  vines.length = 0
  fires.length = 0
  for (let x = 0; x < MAP_W; x++) {
    const kind = treasureKind(OBJECTS[x])
    if (kind && top[x] >= 0) treasures.push({ x: x * T + 6, y: top[x] * T - 24, kind, taken: false, bob: x * 0.7 })
    const underKind = treasureKind(UNDER_OBJECTS[x])
    if (underKind) treasures.push({ x: x * T + 6, y: UNDER_FLOOR * T - 24, kind: underKind, taken: false, bob: x * 0.7 })
    const ek = enemyKind(OBJECTS[x])
    if (ek && top[x] >= 0) spawnEnemy(ek, x, top[x] * T, false)
    const uek = enemyKind(UNDER_OBJECTS[x])
    if (uek) spawnEnemy(uek, x, UNDER_FLOOR * T, true)
    if (OBJECTS[x] === 'i' && top[x] >= 0) idol = { x: x * T + 2, y: top[x] * T - 46, w: 30, h: 44 }
  }
  for (let x = 0; x < MAP_W; x++) {
    if (SURFACE[x] !== 'v' && SURFACE[x] !== 'p') continue
    const c = SURFACE[x]
    let end = x
    while (end + 1 < MAP_W && SURFACE[end + 1] === c) end++
    const y = c === 'v' ? 5 * T + (Math.floor(x / 20) % 2) * T : 6 * T
    if (c === 'v') vines.push({ x: Math.floor((x + end + 1) / 2) * T, y, len: 142 })
    fires.push({ x: x * T, y: (SURFACE_Y + 2) * T + 2, w: (end - x + 1) * T, h: 24 })
    x = end
  }
}

function spawnEnemy(kind: EnemyKind, tx: number, floorY: number, underground: boolean): void {
  const w = kind === 'cobra' ? 20 : kind === 'log' ? 26 : 22
  const h = kind === 'cobra' ? 24 : kind === 'log' ? 22 : 16
  const x = tx * T + (T - w) / 2
  enemies.push({ x, y: floorY - h, homeX: x, w, h, kind, vx: kind === 'cobra' ? 0 : (tx % 2 ? -1 : 1), cool: 1 + (tx % 5) * 0.2, underground })
}
buildObjects()

function readBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function writeBest(value: number): void {
  try { localStorage.setItem(BEST_KEY, String(value)) } catch { /* storage unavailable */ }
}

let mode: Mode = 'title'
let score = 0
let best = readBest()
let lives = 3
let round = 1
let timeLeft = 1200
let camX = 0
let shake = 0
let bannerTime = 0
let particles: Particle[] = []
let shots: Shot[] = []
let lastStepX = 0
const keys = new Set<string>()
let jumpQueued = false

const player: Player = {
  x: 54, y: SURFACE_Y * T - 28, w: 20, h: 28, vx: 0, vy: 0,
  onGround: false, climb: false, vine: null, face: 1, invuln: 0,
  safeX: 54, safeY: SURFACE_Y * T - 28, walk: 0,
}

function show(node: HTMLElement, visible: boolean): void {
  node.classList.toggle('hidden', !visible)
}
function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
function announce(title: string, sub: string, seconds = 2): void {
  bannerTitle.textContent = title
  bannerSub.textContent = sub
  bannerTime = seconds
  show(banner, true)
}
function updateHud(): void {
  hudScore.textContent = String(score)
  hudRound.textContent = String(round)
  hudTime.textContent = fmtTime(timeLeft)
  hudBest.textContent = String(Math.max(best, score))
  hudLives.textContent = '♥'.repeat(Math.max(0, lives))
  muteBtn.textContent = synth.muted ? '×' : '♪'
}

function resetActors(): void {
  for (const tr of treasures) tr.taken = false
  for (const enemy of enemies) {
    enemy.x = enemy.homeX
    enemy.vx = (Math.floor(enemy.homeX / T) % 2 ? -1 : 1) * (enemy.kind === 'cobra' ? 0 : 1)
    enemy.cool = 1 + (Math.floor(enemy.homeX / T) % 5) * 0.2
  }
  player.x = 54
  player.y = SURFACE_Y * T - player.h
  player.vx = 0
  player.vy = 0
  player.onGround = false
  player.climb = false
  player.vine = null
  player.invuln = 1
  player.safeX = player.x
  player.safeY = player.y
  particles = []
  shots = []
  camX = 0
  shake = 0
}

function startGame(): void {
  synth.unlock()
  score = 0
  lives = 3
  round = 1
  timeLeft = 1200
  resetActors()
  mode = 'playing'
  show(titleScreen, false)
  show(howScreen, false)
  show(overScreen, false)
  show(pauseScreen, false)
  show(hud, true)
  show(touchPad, true)
  show(touchJump, true)
  show(touchHint, true)
  announce('ROUND 1', '20:00 ON THE CLOCK - FIND THE IDOL', 2.2)
  updateHud()
}

function nextRound(): void {
  synth.idol()
  score += 1500 + Math.ceil(timeLeft) * 2
  round++
  timeLeft = Math.max(600, 1200 - (round - 1) * 180)
  lives = Math.min(3, lives + 1)
  resetActors()
  announce(`ROUND ${round}`, 'THE DEEP QUICKENS - NEW PALLETTE', 2.4)
  updateHud()
}

function gameOver(): void {
  mode = 'over'
  if (score > best) { best = score; writeBest(best) }
  finalScore.textContent = String(score)
  finalRound.textContent = String(round)
  finalBest.textContent = String(best)
  show(overScreen, true)
  show(hud, false)
  show(touchPad, false)
  show(touchJump, false)
  show(touchHint, false)
  show(banner, false)
}

function togglePause(): void {
  if (mode === 'playing') { mode = 'paused'; show(pauseScreen, true) }
  else if (mode === 'paused') { mode = 'playing'; show(pauseScreen, false) }
}

function toggleMute(): void {
  synth.unlock()
  synth.setMuted(!synth.muted)
  updateHud()
}

function burst(x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: -40 - Math.random() * 160, life: 0.5 + Math.random() * 0.4, max: 0.9, size: 2 + Math.random() * 3, color })
  }
}

function overlaps(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

function hurt(): void {
  if (player.invuln > 0 || mode !== 'playing') return
  lives--
  synth.hurt()
  shake = 10
  burst(player.x + player.w / 2, player.y + player.h / 2, '#ff795c', 16)
  player.x = player.safeX
  player.y = player.safeY
  player.vx = 0
  player.vy = 0
  player.vine = null
  player.climb = false
  player.invuln = 1.8
  updateHud()
  if (lives <= 0) gameOver()
}

function axisX(): number {
  return (keys.has('right') || keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('left') || keys.has('arrowleft') || keys.has('a') ? 1 : 0)
}
function axisY(): number {
  return (keys.has('down') || keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('up') || keys.has('arrowup') || keys.has('w') ? 1 : 0)
}
function jumpHeld(): boolean {
  return keys.has('jump') || keys.has(' ') || keys.has('w') || keys.has('arrowup')
}

function resolveX(oldX: number): void {
  const dir = Math.sign(player.vx)
  const x0 = Math.floor(player.x / T)
  const x1 = Math.floor((player.x + player.w - 0.01) / T)
  const y0 = Math.floor(player.y / T)
  const y1 = Math.floor((player.y + player.h - 0.01) / T)
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!solidAt(tx, ty)) continue
      if (dir > 0) player.x = Math.min(player.x, tx * T - player.w)
      else if (dir < 0) player.x = Math.max(player.x, (tx + 1) * T)
      else player.x = oldX
      player.vx = 0
    }
  }
}

function resolveY(oldY: number): void {
  const dir = Math.sign(player.vy)
  const x0 = Math.floor(player.x / T)
  const x1 = Math.floor((player.x + player.w - 0.01) / T)
  const y0 = Math.floor(player.y / T)
  const y1 = Math.floor((player.y + player.h - 0.01) / T)
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!solidAt(tx, ty)) continue
      if (dir > 0) {
        player.y = Math.min(player.y, ty * T - player.h)
        player.onGround = true
      } else if (dir < 0) player.y = Math.max(player.y, (ty + 1) * T)
      else player.y = oldY
      player.vy = 0
    }
  }
}

function ladderColumn(): boolean {
  const tx = Math.floor((player.x + player.w / 2) / T)
  return tx >= 0 && tx < MAP_W && ladder[tx] === 1
}

function tryGrabVine(): boolean {
  if (player.vine || player.onGround) return false
  const cx = player.x + player.w / 2
  const cy = player.y + player.h / 2
  let bestVine: Vine | null = null
  let bestDist = Infinity
  for (const v of vines) {
    const d = Math.abs(cx - v.x)
    if (d < 52 && cy > v.y + 30 && cy < v.y + 240 && d < bestDist) { bestVine = v; bestDist = d }
  }
  if (!bestVine) return false
  const rope = Math.max(90, Math.min(200, Math.hypot(cx - bestVine.x, cy - bestVine.y)))
  player.vine = {
    x: bestVine.x, y: bestVine.y, rope,
    angle: Math.atan2(cx - bestVine.x, cy - bestVine.y),
    spin: Math.max(-1.6, Math.min(1.6, player.vx / rope)),
  }
  synth.swing()
  return true
}

function updatePlayer(dt: number): void {
  const ax = axisX()
  const ay = axisY()
  if (ax !== 0) player.face = ax
  if (player.invuln > 0) player.invuln -= dt

  if (jumpQueued && player.vine) {
    const g = player.vine
    const tx = Math.cos(g.angle) * g.rope * g.spin
    const ty = -Math.sin(g.angle) * g.rope * g.spin
    player.vx = Math.max(-400, Math.min(400, tx * 0.9 + ax * 90))
    player.vy = Math.max(-520, Math.min(280, ty * 0.9 - 180))
    player.vine = null
    player.onGround = false
    synth.jump()
  } else if (jumpQueued && player.climb) {
    player.climb = false
    player.vy = -270
    synth.jump()
  } else if (jumpQueued && player.onGround) {
    player.vy = -365
    player.onGround = false
    synth.jump()
  } else if (jumpQueued) tryGrabVine()
  jumpQueued = false

  if (player.vine) {
    const g = player.vine
    g.spin += (-(GRAVITY / g.rope) * Math.sin(g.angle) + ax * 2.1) * dt
    g.spin *= 0.999
    g.spin = Math.max(-2.5, Math.min(2.5, g.spin))
    g.angle += g.spin * dt
    player.x = g.x + Math.sin(g.angle) * g.rope - player.w / 2
    player.y = g.y + Math.cos(g.angle) * g.rope - player.h / 2
    player.onGround = false
    return
  }

  if (!player.climb && ay !== 0 && ladderColumn()) {
    const cx = player.x + player.w / 2
    const tx = Math.floor(cx / T)
    const floorY = top[tx] >= 0 ? top[tx] * T : SURFACE_Y * T
    const nearTop = Math.abs(player.y + player.h - floorY) < 14
    const inShaft = player.y + player.h > SURFACE_Y * T + 4 && player.y < UNDER_FLOOR * T
    if (nearTop || inShaft) { player.climb = true; player.y += 3; player.vy = 0 }
  }

  if (player.climb) {
    if (!ladderColumn()) player.climb = false
    else {
      player.vx = ax * 70
      player.vy = ay * 125
      const cx = player.x + player.w / 2
      const tx = Math.floor(cx / T)
      const surfaceY = top[tx] >= 0 ? top[tx] * T : SURFACE_Y * T
      if (ay < 0 && player.y + player.h <= surfaceY) { player.y = surfaceY - player.h; player.climb = false; player.vy = 0 }
      if (player.y + player.h >= UNDER_FLOOR * T) { player.y = UNDER_FLOOR * T - player.h; player.climb = false; player.vy = 0 }
    }
  }

  if (!player.climb) {
    const speed = 195 + (round - 1) * 9
    const target = ax * speed
    const accel = player.onGround ? 15 : 4
    player.vx += (target - player.vx) * Math.min(1, dt * accel)
    if (ax === 0 && Math.abs(player.vx) < 2) player.vx = 0
    player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt)
    if (player.vy < 0 && !jumpHeld()) player.vy += 1500 * dt
    player.onGround = false
  }

  const oldX = player.x
  player.x += player.vx * dt
  if (player.climb && !solidAt(Math.floor((player.x + player.w / 2) / T), Math.floor((player.y + player.h / 2) / T))) {
    // ladder shafts are open; only world bounds are enforced here
    if (player.x < 0) player.x = 0
    if (player.x + player.w > MAP_W * T) player.x = MAP_W * T - player.w
  } else resolveX(oldX)

  const oldY = player.y
  player.y += player.vy * dt
  if (player.climb) {
    if (player.y + player.h >= UNDER_FLOOR * T) { player.y = UNDER_FLOOR * T - player.h; player.climb = false; player.vy = 0 }
  } else resolveY(oldY)

  if (player.x < 0) player.x = 0
  if (player.x + player.w > MAP_W * T) player.x = MAP_W * T - player.w
  if (player.y > MAP_H * T) { player.x = player.safeX; player.y = player.safeY; hurt(); return }

  if (player.onGround) {
    const footX = Math.floor((player.x + player.w / 2) / T)
    if (top[footX] >= 0 && player.y + player.h <= top[footX] * T + 2) {
      player.safeX = player.x
      player.safeY = player.y
    }
    if (Math.abs(player.x - lastStepX) > 34 && Math.abs(player.vx) > 20) { synth.step(); lastStepX = player.x }
    if (Math.abs(player.vx) > 20) player.walk += dt * 12
  }
}

function updateEnemies(dt: number): void {
  const scale = 1 + (round - 1) * 0.16
  for (const e of enemies) {
    if (e.kind === 'cobra') {
      e.cool -= dt * scale
      if (e.cool <= 0 && Math.abs(player.x - e.x) < 430 && Math.abs(player.y - e.y) < 90 && mode === 'playing') {
        const dir = player.x > e.x ? 1 : -1
        shots.push({ x: e.x + e.w / 2 + dir * 10, y: e.y + 9, vx: dir * 165 * scale, life: 2.4 })
        e.cool = 2.5
      }
      continue
    }
    const speed = (e.kind === 'log' ? 62 : 32) * scale
    e.vx = e.vx >= 0 ? speed : -speed
    const ahead = e.vx > 0 ? e.x + e.w + 3 : e.x - 3
    const floorY = e.underground ? UNDER_FLOOR * T : (top[Math.floor(ahead / T)] >= 0 ? top[Math.floor(ahead / T)] * T : -9999)
    const supported = e.underground || floorY > 0
    if (!supported || ahead < 0 || ahead > MAP_W * T) e.vx = -e.vx
    e.x += e.vx * dt
    if (overlaps(player.x, player.y, player.w, player.h, e.x, e.y, e.w, e.h)) hurt()
  }
  for (const s of shots) {
    s.x += s.vx * dt
    s.life -= dt
    if (s.life <= 0 || solidAt(Math.floor(s.x / T), Math.floor(s.y / T))) s.life = 0
    if (overlaps(player.x, player.y, player.w, player.h, s.x - 5, s.y - 5, 10, 10)) { s.life = 0; hurt() }
  }
  shots = shots.filter((s) => s.life > 0)
}

function updatePickups(dt: number): void {
  for (const tr of treasures) {
    if (tr.taken) continue
    tr.bob += dt * 3
    if (overlaps(player.x, player.y, player.w, player.h, tr.x - 3, tr.y - 4, 26, 26)) {
      tr.taken = true
      score += TREASURE_POINTS[tr.kind]
      synth.pickup(tr.kind)
      burst(tr.x + 10, tr.y + 10, TREASURE_COLORS[tr.kind], 10)
      updateHud()
    }
  }
  if (overlaps(player.x, player.y, player.w, player.h, idol.x, idol.y, idol.w, idol.h)) nextRound()
  for (const f of fires) {
    if (player.y < SURFACE_Y * T + 4 && player.y + player.h > f.y + 6 && player.x + player.w > f.x + 3 && player.x < f.x + f.w - 3) hurt()
  }
  // stationary cobras damage on contact
  for (const e of enemies) {
    if (e.kind === 'cobra' && overlaps(player.x, player.y, player.w, player.h, e.x, e.y, e.w, e.h)) hurt()
  }
}

function update(dt: number): void {
  timeLeft -= dt
  if (timeLeft <= 0) { timeLeft = 0; updateHud(); gameOver(); return }
  updatePlayer(dt)
  updateEnemies(dt)
  updatePickups(dt)
  for (const p of particles) {
    p.life -= dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 400 * dt
  }
  particles = particles.filter((p) => p.life > 0)
  const target = Math.max(0, Math.min(MAP_W * T - W, player.x - W * 0.42))
  camX += (target - camX) * Math.min(1, dt * 7)
  if (shake > 0) shake = Math.max(0, shake - dt * 26)
  if (bannerTime > 0) {
    bannerTime -= dt
    if (bannerTime <= 0) show(banner, false)
  }
  updateHud()
}

function rect(x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function drawBackground(theme: typeof THEMES[number]): void {
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, theme.sky)
  sky.addColorStop(0.55, theme.haze)
  sky.addColorStop(1, '#0a1a10')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  for (let i = -1; i < 8; i++) {
    const x = i * 260 - (camX * 0.18) % 260
    rect(x, 190 + (i % 3) * 26, 210, 190, theme.far)
    rect(x + 35, 150 + (i % 2) * 34, 120, 90, theme.far)
    rect(x + 12, 340, 34, 70, theme.far)
  }
  rect(0, 0, W, 46, '#07170e')
  for (let i = -1; i < 14; i++) {
    const x = i * 86 - (camX * 0.32) % 86
    rect(x, 0, 62, 25 + (i % 3) * 8, '#0c2a17')
    rect(x + 10, 22 + (i % 3) * 8, 3, 40 + (i % 4) * 18, '#17492a')
    rect(x + 42, 26, 3, 32, '#17492a')
  }
  rect(0, 13 * T, W, H - 13 * T, theme.cave)
  for (let i = 0; i < 20; i++) {
    const x = i * 52 - (camX * 0.08) % 52
    ctx.strokeStyle = 'rgba(255,255,255,0.035)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, 16 * T, 30, Math.PI, 0)
    ctx.stroke()
  }
}

function drawTiles(theme: typeof THEMES[number]): void {
  const from = Math.max(0, Math.floor(camX / T) - 1)
  const to = Math.min(MAP_W, Math.ceil((camX + W) / T) + 1)
  for (let tx = from; tx < to; tx++) {
    for (let ty = 0; ty < MAP_H; ty++) {
      if (!solidAt(tx, ty)) continue
      const x = tx * T - camX
      const y = ty * T
      const cave = ty >= UNDER_Y - 1
      rect(x, y, T, T, cave ? (tx + ty) % 2 ? theme.dark : theme.dirt : (tx + ty) % 2 ? theme.dirt : theme.dark)
      rect(x + 2 + ((tx * 7 + ty * 3) % 9), y + 4 + ((tx * 3 + ty * 5) % 15), 6, 4, cave ? '#5d4b3a' : '#9a6a3e')
      rect(x + 18, y + 19, 5, 3, cave ? '#2a3529' : '#583420')
      if (!solidAt(tx, ty - 1) && ty > 0) {
        rect(x, y, T, 5, theme.grass)
        rect(x + 4, y - 4, 3, 5, theme.grass)
        rect(x + 21, y - 6, 3, 7, theme.grass)
      }
    }
    if (ladder[tx]) {
      const x = tx * T + 11 - camX
      const start = top[tx] >= 0 ? top[tx] * T + T : SURFACE_Y * T + T
      rect(x, start, 3, UNDER_FLOOR * T - start, '#8a5f35')
      for (let y = start + 4; y < UNDER_FLOOR * T; y += 14) rect(x - 6, y, 15, 3, '#c78c4d')
    }
  }
}

function drawVines(): void {
  for (const v of vines) {
    if (v.x - camX < -80 || v.x - camX > W + 80) continue
    const sway = Math.sin(performance.now() / 700 + v.x) * 8
    ctx.strokeStyle = '#3f9c55'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(v.x - camX, v.y)
    ctx.quadraticCurveTo(v.x - camX + sway, v.y + v.len / 2, v.x - camX + sway * 0.4, v.y + v.len)
    ctx.stroke()
    for (let i = 1; i <= 3; i++) {
      const ly = v.y + (v.len / 4) * i
      rect(v.x - camX + sway * 0.6 - 8, ly, 8, 4, '#6fd47a')
    }
    rect(v.x - camX - 16, v.y - 5, 32, 6, '#2b6d3a')
  }
}

function drawTreasures(): void {
  for (const tr of treasures) {
    if (tr.taken) continue
    const x = tr.x - camX
    if (x < -30 || x > W + 30) continue
    const y = tr.y + Math.sin(tr.bob) * 2
    const c = TREASURE_COLORS[tr.kind]
    if (tr.kind === 'diamond') {
      ctx.save()
      ctx.translate(x + 10, y + 10)
      ctx.rotate(Math.PI / 4)
      rect(-8, -8, 16, 16, c)
      rect(-4, -4, 8, 8, '#e2fbff')
      ctx.restore()
    } else if (tr.kind === 'bag') {
      rect(x + 2, y + 5, 17, 14, c)
      rect(x + 6, y + 2, 9, 4, '#8b5a2b')
      rect(x + 5, y + 10, 4, 3, '#f6d79b')
    } else if (tr.kind === 'silver') {
      rect(x, y + 8, 21, 9, c)
      rect(x + 4, y + 3, 14, 6, '#eef7fb')
      rect(x + 2, y + 11, 17, 2, '#93a9b8')
    } else {
      rect(x, y + 8, 21, 9, c)
      rect(x + 4, y + 3, 14, 6, '#ffe9a3')
      rect(x + 2, y + 11, 17, 2, '#c08a2c')
    }
  }
  const ix = idol.x - camX
  if (ix > -60 && ix < W + 60) {
    const glow = 0.5 + Math.sin(performance.now() / 260) * 0.5
    ctx.globalAlpha = 0.14 + glow * 0.18
    rect(ix - 12, idol.y - 12, idol.w + 24, idol.h + 24, THEMES[(round - 1) % THEMES.length].accent)
    ctx.globalAlpha = 1
    rect(ix + 3, idol.y + 16, 24, 24, '#b8762c')
    rect(ix + 6, idol.y + 2, 18, 18, '#e0a13d')
    rect(ix + 8, idol.y + 7, 4, 4, '#2b1608')
    rect(ix + 18, idol.y + 7, 4, 4, '#2b1608')
    rect(ix + 10, idol.y + 27, 10, 4, '#ffe083')
    rect(ix + 1, idol.y + 40, 28, 4, '#6b3e18')
  }
}

function drawEnemies(): void {
  for (const e of enemies) {
    const x = e.x - camX
    if (x < -50 || x > W + 50) continue
    if (e.kind === 'scorpion') {
      rect(x + 2, e.y + 7, 18, 8, '#7c3f26')
      rect(x + 7, e.y + 2, 9, 7, '#a45a32')
      rect(x - 4, e.y + 8, 6, 4, '#a45a32')
      rect(x + 19, e.y + 8, 6, 4, '#a45a32')
      rect(x + 4, e.y + 15, 3, 4, '#452318')
      rect(x + 15, e.y + 15, 3, 4, '#452318')
      rect(x + (e.vx > 0 ? 20 : 0), e.y - 2, 3, 9, '#d26c42')
    } else if (e.kind === 'cobra') {
      rect(x + 4, e.y + 13, 13, 11, '#357d4e')
      rect(x + 6, e.y + 3, 9, 13, '#4ba465')
      rect(x + 8, e.y, 5, 5, '#69c67d')
      rect(x + 7, e.y + 5, 2, 2, '#ffdf65')
      rect(x + 12, e.y + 5, 2, 2, '#ffdf65')
    } else {
      ctx.save()
      ctx.translate(x + e.w / 2, e.y + e.h / 2)
      ctx.rotate((e.x / 22) % (Math.PI * 2))
      rect(-11, -9, 22, 18, '#8d5a30')
      rect(-7, -9, 3, 18, '#c1874b')
      rect(3, -9, 3, 18, '#5f3a21')
      rect(-3, -3, 6, 6, '#b87b40')
      ctx.restore()
    }
  }
  for (const s of shots) rect(s.x - camX - 4, s.y - 4, 8, 8, '#8ff08c')
}

function drawFires(): void {
  const t = performance.now() / 90
  for (const f of fires) {
    const x = f.x - camX
    if (x + f.w < 0 || x > W) continue
    rect(x, f.y + 14, f.w, 10, '#3a1007')
    for (let i = 0; i < f.w; i += 11) {
      const h = 12 + Math.sin(t + i * 0.4) * 6
      rect(x + i, f.y + 22 - h, 8, h, '#ff6b2c')
      rect(x + i + 2, f.y + 22 - h * 0.6, 4, h * 0.6, '#ffd45e')
    }
  }
}

function drawPlayer(): void {
  if (player.invuln > 0 && Math.floor(player.invuln * 12) % 2 === 0) return
  const x = player.x - camX
  const y = player.y
  const leg = Math.sin(player.walk) * 3
  rect(x + 4, y + 22, 5, 6 + leg, '#243a32')
  rect(x + 12, y + 22, 5, 6 - leg, '#243a32')
  rect(x + 3, y + 11, 15, 12, '#2a8b76')
  rect(x + 3, y + 11, 4, 11, '#1d6a59')
  rect(x + (player.face > 0 ? 17 : 0), y + 13, 4, 9, '#e6ae7d')
  rect(x + 6, y + 3, 10, 9, '#e6ae7d')
  rect(x + 3, y, 16, 4, '#c58a3d')
  rect(x + 6, y - 4, 11, 5, '#c58a3d')
  rect(x + 12 + (player.face > 0 ? 2 : 0), y + 6, 2, 2, '#1b2a20')
  if (player.vine) {
    const g = player.vine
    ctx.strokeStyle = '#53b868'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(g.x - camX, g.y)
    ctx.lineTo(player.x + player.w / 2 - camX, player.y + 2)
    ctx.stroke()
  }
}

function drawParticles(): void {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max)
    rect(p.x - camX, p.y, p.size, p.size, p.color)
  }
  ctx.globalAlpha = 1
}

function draw(): void {
  const theme = THEMES[(round - 1) % THEMES.length]
  ctx.save()
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
  drawBackground(theme)
  drawTiles(theme)
  drawVines()
  drawFires()
  drawTreasures()
  drawEnemies()
  drawPlayer()
  drawParticles()
  ctx.restore()
  // low-health vignette and scanline texture
  if (lives === 1 && mode === 'playing') {
    ctx.strokeStyle = 'rgba(255,80,60,0.35)'
    ctx.lineWidth = 14
    ctx.strokeRect(7, 7, W - 14, H - 14)
  }
  rect(0, 0, W, H, 'rgba(0,0,0,0)')
}

const gameKeys = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'w', 'a', 's', 'd', 'p', 'm', 'enter'])
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase()
  if (gameKeys.has(k)) e.preventDefault()
  if (!e.repeat && k === 'p') togglePause()
  if (!e.repeat && k === 'm') toggleMute()
  if (!e.repeat && k === 'enter' && (mode === 'title' || mode === 'over')) startGame()
  if (!e.repeat && (k === ' ' || k === 'w' || k === 'arrowup')) jumpQueued = true
  keys.add(k)
})
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => keys.clear())

el<HTMLButtonElement>('btn-play').addEventListener('click', startGame)
el<HTMLButtonElement>('btn-restart').addEventListener('click', startGame)
el<HTMLButtonElement>('btn-resume').addEventListener('click', togglePause)
el<HTMLButtonElement>('btn-pause').addEventListener('click', togglePause)
el<HTMLButtonElement>('btn-mute').addEventListener('click', toggleMute)
el<HTMLButtonElement>('btn-how').addEventListener('click', () => { show(titleScreen, false); show(howScreen, true) })
el<HTMLButtonElement>('btn-how-back').addEventListener('click', () => { show(howScreen, false); show(titleScreen, true) })
el<HTMLButtonElement>('btn-title').addEventListener('click', () => {
  mode = 'title'
  show(overScreen, false)
  show(titleScreen, true)
  show(hud, false)
})

for (const btn of Array.from(touchPad.querySelectorAll<HTMLButtonElement>('.pad-btn'))) {
  const key = btn.dataset.key ?? ''
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(key); synth.unlock() })
  const release = (e: Event) => { e.preventDefault(); keys.delete(key) }
  btn.addEventListener('pointerup', release)
  btn.addEventListener('pointercancel', release)
  btn.addEventListener('pointerleave', release)
}
touchJump.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add('jump'); jumpQueued = true; synth.unlock() })
const releaseJump = (e: Event) => { e.preventDefault(); keys.delete('jump') }
touchJump.addEventListener('pointerup', releaseJump)
touchJump.addEventListener('pointercancel', releaseJump)

let last = performance.now()
function frame(now: number): void {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000))
  last = now
  if (mode === 'playing') update(dt)
  else if (mode === 'title' || mode === 'over') {
    camX += dt * 24
    if (camX > MAP_W * T - W) camX = 0
  }
  draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
updateHud()
