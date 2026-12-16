import * as T from './three.js'

export function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

export function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}

export function texture(ctx) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Tileable octaves. Include one extra row and column for wraparound interpolation.
function grain(c, rand, w, h, alpha) {
  const seed = canvas(w + 1, h + 1)
  const pixels = seed.createImageData(w + 1, h + 1)
  const data = pixels.data
  for (let y = 0; y <= h; y++)
    for (let x = 0; x <= w; x++) {
      const k = 4 * (y * (w + 1) + x)
      const n = x === w || y === h ? data[4 * ((y % h) * (w + 1) + (x % w))] : rand() * 255
      data[k] = data[k + 1] = data[k + 2] = n
      data[k + 3] = 255
    }
  seed.putImageData(pixels, 0, 0)
  c.globalAlpha = alpha
  c.drawImage(seed.canvas, 0.5, 0.5, w, h, 0, 0, c.canvas.width, c.canvas.height)
  c.globalAlpha = 1
}

// A joint, scratch or fine streak of water staining.
function stroke(c, x, y, dx, dy, width, paint) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dx, y + dy)
  c.strokeStyle = paint
  c.lineWidth = width
  c.stroke()
}

// Lay out independent courses of split limestone. Cut the blocks that
// straddle the texture boundary only once, so the mortar wraps cleanly.
function paving(c, rand, n) {
  c.fillStyle = '#b0a999'
  c.fillRect(0, 0, n, n)
  for (let y = 0; y < n;) {
    let h = Math.floor(42 + rand() * 32)
    if (n - y - h < 42) h = n - y
    const start = -Math.floor(rand() * 56)
    for (let x = start; x < start + n;) {
      let w = Math.floor(73 + rand() * 70)
      if (start + n - x - w < 62) w = start + n - x
      const r = 2 + rand() * 9
      const value = 213 + Math.floor(rand() * 39)
      for (const u of x < 0 ? [x, x + n] : [x]) {
        c.beginPath()
        c.roundRect(u + 1, y + 1, w - 2, h - 2, r)
        c.fillStyle = 'rgb(' + [value, value, value] + ')'
        c.fill()
        c.lineWidth = 1.8
        c.strokeStyle = '#8c807265'
        c.stroke()
        stroke(c, u + r, y + 2, w - r * 2, 0, 1.5, '#ffffffbb')
        stroke(c, u + 2, y + r, 0, h - r * 2, 1.3, '#ffffff99')
      }
      // Mineral chips erode the long edges and soften the sawn outline.
      for (let j = 0; j < 32; j++) {
        const u = x + rand() * w,
          v = y + rand() * 5
        c.fillStyle = rand() < 0.5 ? '#77655755' : '#fff6'
        c.fillRect((u + n) % n, v, rand() * 6, rand() * 3)
      }
      x += w
    }
    y += h
  }
}

function timber(c, rand, n) {
  for (let y = 0; y < n; y += 64) {
    const v = Math.floor(215 + rand() * 36)
    c.fillStyle = 'rgb(' + [v, v, v] + ')'
    c.fillRect(0, y, n, 64)
    c.fillStyle = '#807469'
    c.fillRect(0, y, n, 2)
    c.fillStyle = '#faf5e9'
    c.fillRect(0, y + 2, n, 1)
    const x = 60 + rand() * (n - 120),
      mid = y + 18 + rand() * 28
    // Fibres split and rejoin as they run past the knot.
    for (let i = 0; i < 80; i++) {
      const h = y + 3 + rand() * 60
      const bend = 8 * Math.sign(h - mid) * Math.exp(-Math.abs(h - mid) * 0.07)
      c.beginPath()
      c.moveTo(0, h)
      c.bezierCurveTo(x - 52, h + rand() * 4 - 2, x - 30, h + bend, x, h + bend)
      c.bezierCurveTo(x + 30, h + bend, x + 52, h + rand() * 4 - 2, n, h)
      c.lineWidth = 0.3 + rand() * 1.25
      c.strokeStyle = rand() < 0.55 ? '#64503638' : '#fffffa68'
      c.stroke()
    }
    for (let i = 1; i < 4; i++) {
      c.beginPath()
      c.ellipse(x, mid, i * 4, i * 1.45, 0, 0, Math.PI * 2)
      c.fillStyle = '#5b403443'
      c.fill()
    }
  }
}

function panels(c, rand, n, steel) {
  // Fine vertical runoff beneath form ties or fasteners.
  const pitch = steel ? 256 : n
  for (let x = 0; x < n; x += pitch) {
    if (steel) {
      stroke(c, x + 2, 0, 0, n, 2, '#62544f95')
      stroke(c, x + 4, 0, 0, n, 1.6, '#fff')
    }
    for (let y = 56; y < n; y += 256) {
      for (const u of [x + 13, x + pitch - 12]) {
        const h = 4 + rand() ** 2 * 68
        const runoff = c.createLinearGradient(u, y, u, y + h)
        runoff.addColorStop(0, steel ? '#60311b44' : '#514d4025')
        runoff.addColorStop(1, '#49463f00')
        for (let j = 0; j < 4; j++) stroke(c, u + rand() * 7 - 4, y, 0, h, 1 + rand() * 6, runoff)
        for (const [offset, r, tint] of [
          [1, 2.9, '#fff'],
          [0, 2.9, '#736c64'],
          [-0.5, 2.1, steel ? '#fafafa' : '#9a9490'],
        ]) {
          c.beginPath()
          c.arc(u, y + offset, r, 0, 2 * Math.PI)
          c.fillStyle = tint
          c.fill()
        }
      }
    }
  }
  // Flecks of oxidized paint and scattered pores in the casting.
  for (let i = 0; i < (steel ? 63 : 220); i++) {
    const x = rand() * n,
      y = rand() * n
    const reach = rand() * (steel ? 16 : 5)
    for (let j = 0; j < 8; j++) {
      const u = x + (rand() - 0.5) * reach,
        v = y + (rand() - 0.5) * reach
      const w = rand() * (steel ? 2.1 : 1.5)
      c.fillStyle = '#ffffff99'
      c.fillRect(u, v + 1, w, 1.5)
      c.fillStyle = steel ? '#60301db0' : '#524f4b56'
      c.fillRect(u, v, w, 1.5)
    }
  }
}

function concrete(c, rand, n) {
  // Wide pours, shallow saw cuts, short fractures that wander off the joins.
  for (const y of [108, 504]) {
    stroke(c, 0, y, n, 0, 5, '#695f523f')
    stroke(c, 0, y, n, 0, 1.6, '#695e54c4')
    stroke(c, 0, y + 1.6, n, 0, 1, '#fff')
  }
  for (const [x, y, h] of [
    [195, 108, 396],
    [564, 504, n - 504],
    [564, 0, 108],
  ]) {
    stroke(c, x, y, 0, h, 4, '#6a605a40')
    stroke(c, x, y, 0, h, 1, '#574e47a0')
    stroke(c, x + 1, y, 0, h, 1, '#fff')
  }
  for (let i = 0; i < 9; i++) {
    let x = 80 + rand() * (n - 160),
      y = i % 2 ? 108 : 504
    const drift = rand() * 7 - 3.5
    for (let j = 0; j < 21; j++) {
      const dx = drift + rand() * 8 - 4,
        dy = (i % 3 ? 1 : -1) * (rand() * 6 - 1)
      stroke(c, x, y, dx, dy, 1.5 - j * 0.06, '#6c645e80')
      x += dx
      y += dy
    }
  }
}

function paint(type, n) {
  const c = canvas(n),
    rand = seeded(3717 + type.charCodeAt(1))
  c.fillStyle = '#f8f8f8'
  c.fillRect(0, 0, n, n)
  const wood = type === 'oak',
    steel = type === 'steel',
    plain = type === 'grain' || type === 'sea'
  if (type === 'paving') paving(c, rand, n)
  if (wood) timber(c, rand, n)
  if (steel || type === 'cast') panels(c, rand, n, steel)
  if (type === 'slab') concrete(c, rand, n)
  c.globalCompositeOperation = 'multiply'
  for (const size of [9, 32, 117, plain || wood ? n : 280]) {
    const w = wood ? Math.ceil(size / 9) : size
    const h = steel && size < n ? Math.ceil(size / 5) : size
    grain(c, rand, w, h, size === n ? 0.15 : 0.058)
  }
  c.globalCompositeOperation = 'source-over'
  if (type === 'sea') {
    grain(c, rand, 256, 12, 0.5)
    grain(c, rand, 192, 26, 0.3)
  }
  if (plain || wood)
    for (let i = 0; i < 3800; i++) {
      const x = rand() * n,
        y = rand() * n
      c.fillStyle = rand() > 0.45 ? '#51473a55' : '#fff9'
      c.fillRect(x, y, rand() * (wood ? 14 : 2.4), rand() * 1.7)
    }
  if (steel || type === 'slab')
    for (let i = 0; i < 86; i++) {
      const x = rand() * n,
        y = rand() * n
      const dx = rand() * 46 - 23,
        dy = rand() * 12 - 6
      stroke(c, x, y, dx, dy, 1, '#63513a52')
      stroke(c, x, y + 1, dx, dy, 1, '#ffffffa0')
    }
  return c
}

// Red and green store tangent slopes, blue holds value and alpha holds
// independent weathering sampled across several tiles in the material.
function packed(c, n, strength, wood) {
  const pigment = c.getImageData(0, 0, n, n).data
  const rand = seeded(447)
  grain(c, rand, 8, 8, 1)
  grain(c, rand, 31, 31, 0.3)
  grain(c, rand, 84, 84, 0.21)
  const data = c.getImageData(0, 0, n, n).data
  // Fine grit and flecks of aggregate. Work in the pixel buffer here
  // instead of submitting thousands of canvas draws on every map change.
  if (!wood) {
    let state = 1337
    for (let i = 1; i < pigment.length; i += 4) {
      state = (Math.imul(state, 1664525) + 1013904223) | 0
      const fleck = state >>> 24
      pigment[i] += (state >> 27) - 9 + (fleck === 1 ? -67 : fleck === 2 ? 52 : 0)
    }
  }
  const stride = n * 4
  for (let y = 0; y < n; y++) {
    const above = y === 0 ? (n - 1) * stride : -stride
    const below = y === n - 1 ? -(n - 1) * stride : stride
    for (let x = 0, k = y * stride; x < n; x++, k += 4) {
      const left = pigment[k + 1 + (x === 0 ? stride - 4 : -4)]
      const right = pigment[k + 1 + (x === n - 1 ? 4 - stride : 4)]
      data[k + 3] = data[k]
      data[k] = 128 + strength * (left - right)
      data[k + 1] = 128 + strength * (pigment[k + 1 + below] - pigment[k + 1 + above])
      data[k + 2] = pigment[k + 1]
    }
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.flipY = map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function surface(type) {
  const n = ['paving', 'slab'].includes(type) ? 768 : 512
  const c = paint(type, n)
  const scale = { paving: 0.59, slab: 0.42, cast: 0.47, steel: 0.33, oak: 0.44 }[type]
  return scale ? packed(c, n, scale, type === 'oak') : texture(c)
}
