import { eye } from './arena.js'
import { fov } from './views.js'

const depth = 9
const duration = 30
const laneSpeeds = [1, 0.86, 1.13]
const samplesPerSecond = 60
const drills = {
  flick: { count: [3, 4, 5], radius: [0.5, 0.38, 0.275] },
  micro: { count: [2, 2, 2], radius: [0.28, 0.215, 0.17] },
  track: { count: [1, 1, 1], radius: [0.54, 0.4, 0.29] },
  switch: { count: [3, 3, 3], radius: [0.46, 0.37, 0.285] },
}

// Ray vs. the actual 3D sphere. The silhouette is not a screen-space circle
// near the edges of the field of view. The ray needn't be normalized.
function touches({ x, y, z, r }, [dx, dy, dz]) {
  y -= eye
  const dot = dx * x + dy * y + dz * z
  return dot > 0 && dot * dot >= (x * x + y * y + z * z - r * r) * (dx * dx + dy * dy + dz * dz)
}

export class Drill {
  targets = []
  bursts = []
  elapsed = 0
  score = 0
  hits = 0
  shots = 0
  combo = 0
  bestCombo = 0
  kills = 0
  nextId = 0

  constructor(mode, difficulty, aspect, random = Math.random) {
    this.mode = mode
    this.level = ['easy', 'normal', 'hard'].indexOf(difficulty)
    if (!Object.hasOwn(drills, mode) || this.level < 0) throw new RangeError('Invalid drill')
    this.random = random
    this.speed = [0.59, 0.98, 1.5][this.level]
    this.resize(aspect)
  }

  get done() {
    return this.elapsed >= duration
  }

  get accuracy() {
    return this.shots ? Math.round((100 * this.hits) / this.shots) : 0
  }

  resize(aspect) {
    if (this.done) return
    const { radius, count } = drills[this.mode]
    const slope =
      Math.tan((fov * Math.PI) / 360) * (Number.isFinite(aspect) && aspect > 0 ? aspect : 1)
    // Leave a margin even at the widest point of the silhouette.
    this.r = Math.min(radius[this.level], depth * slope * 0.26)
    const extent = depth * slope * 0.94 - this.r * Math.hypot(1, slope)
    const width = Math.min(this.mode === 'micro' ? 1.85 : 5.3, extent)
    if (width === this.width) return
    this.width = width
    if (this.targets.length && ['track', 'switch'].includes(this.mode)) {
      for (const target of this.targets) target.r = this.r
      this.move(this.elapsed)
      return
    }
    this.targets.length = 0
    for (let i = 0; i < count[this.level]; i++) this.spawn(i)
    this.move(this.elapsed)
  }

  spawn(slot) {
    const maxHp = this.mode === 'switch' ? 3 : 1
    const t = { id: ++this.nextId, x: 0, y: eye, z: -depth, r: this.r, hp: maxHp, maxHp }
    if (this.mode === 'track') {
      t.phase = this.random() * 2 * Math.PI
    } else if (this.mode === 'switch') {
      // Separate lanes prevent two moving silhouettes crossing under the reticle.
      const old = this.targets[slot]
      t.phase = old
        ? (old.x > 0 ? -1 : 1) * (0.95 + this.random() * 1.24) -
          this.speed * this.elapsed * laneSpeeds[slot]
        : slot * 2.1 + this.random() * 0.45
    } else {
      const micro = this.mode === 'micro'
      const bottom = micro ? 0.8 : 0.64
      const span = micro ? 1.96 : 4.55
      // Keep the retiring target in the exclusion set until its replacement
      // is positioned. A second click in the same spot must miss.
      let space = -1
      for (let i = 0; i < 55; i++) {
        // Fall back to scanning the board if the random stream repeats itself.
        const x = this.width * (i < 20 ? 2 * this.random() - 1 : ((i - 20) % 5) / 2 - 1)
        const y = bottom + span * (i < 20 ? this.random() : Math.floor((i - 20) / 5) / 6)
        let gap = Infinity
        for (const other of this.targets) gap = Math.min(gap, Math.hypot(other.x - x, other.y - y))
        if (gap > space) {
          space = gap
          t.x = x
          t.y = y
        }
        if (gap >= t.r * 3.3) break
      }
    }
    this.targets[slot] = t
  }

  move(time) {
    const u = time * this.speed
    if (this.mode === 'track') {
      const t = this.targets[0]
      const phase = u + t.phase
      t.x = this.width * (0.74 * Math.sin(phase) + 0.26 * Math.sin(2.41 * u + t.phase))
      t.y = 2.48 + 1.16 * Math.sin(1.43 * u) + 0.54 * Math.sin(0.6 * phase)
    } else if (this.mode === 'switch') {
      this.targets.forEach((t, slot) => {
        t.x = this.width * Math.sin(u * laneSpeeds[slot] + t.phase)
        t.y = 1.08 + 1.76 * slot + 0.13 * Math.sin(1.7 * u + t.phase)
      })
    }
  }

  record(hit) {
    this.shots++
    if (hit) {
      this.hits++
      this.bestCombo = Math.max(this.bestCombo, ++this.combo)
    } else this.combo = 0
  }

  fire(direction) {
    if (this.done || this.mode === 'track') return false
    const slot = this.targets.findIndex((target) => touches(target, direction))
    this.record(slot >= 0)
    if (slot < 0) {
      this.score = Math.max(0, this.score - 25)
      return false
    }
    const t = this.targets[slot]
    if (this.mode === 'switch') this.score += 25
    else this.score += 100 + Math.min(100, (this.combo - 1) * 5)
    if (!--t.hp) {
      this.kills++
      if (this.mode === 'switch') this.score += 50
      this.bursts.push({ x: t.x, y: t.y, z: t.z, r: t.r, age: 0 })
      this.spawn(slot)
      this.move(this.elapsed)
    }
    return true
  }

  step(dt, direction, firing) {
    if (this.done || !Number.isFinite(dt) || dt < 0) return false
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      if ((this.bursts[i].age += dt) >= 0.35) this.bursts.splice(i, 1)
    }
    this.elapsed += dt
    if (this.elapsed >= duration - 1e-9) this.elapsed = duration
    // Sample dwell on the simulation clock, never once per displayed frame.
    // Releasing the trigger still spends the sample and breaks a streak.
    if (this.mode === 'track') {
      const samples = Math.floor(this.elapsed * samplesPerSecond + 1e-8)
      while (this.shots < samples) {
        this.move((this.shots + 1) / samplesPerSecond)
        this.record(firing && touches(this.targets[0], direction))
      }
      this.score = this.hits
    }
    this.move(this.elapsed)
    return this.mode === 'track' && !!firing && touches(this.targets[0], direction)
  }
}
