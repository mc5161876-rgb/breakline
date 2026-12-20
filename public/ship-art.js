// Draw directly from the mount data. +Z is outboard in the ladder's
// frame. The return loops sit outside the player's shoulder line.
export function shipLadders(k, map) {
  const yacht = map.id === 'solstice',
    post = yacht ? 0xc1d6dd : 0x1e2e35,
    grab = yacht ? 0xf3bd60 : 0xfff5c4,
    inset = yacht ? 0x185367 : 0x293c43
  const { box, pipe, local } = k
  for (const { x, z, dx, dz, bottom, top } of map.ladders) {
    const h = top - bottom,
      n = Math.ceil(h / 0.34)
    local(x, bottom, z, Math.atan2(-dx, -dz), () => {
      for (const s of [-1, 1]) {
        const a = 0.398 * s
        box(a, 0.029, 0.098, 0.15, 0.058, 0.15, inset, 'steel')
        pipe([a, 0.045, 0.098], [a, h + 0.49, 0.098], 0.04, post, 'steel')
        for (let i = 0; i < n; i += 4)
          box(a, 0.18 + (i * h) / n, 0.043, 0.107, 0.12, 0.14, post, 'steel')
        pipe([a, h + 0.27, 0.098], [a, h + 0.48, 0.098], 0.047, grab)
        pipe([a, h + 0.48, 0.098], [a, h + 0.58, -0.071], 0.047, grab)
        pipe([a, h + 0.58, -0.071], [a, h + 0.51, -0.287], 0.047, grab)
        pipe([a, h + 0.51, -0.287], [a, h, -0.287], 0.047, post, 'steel')
        box(a, h + 0.02, -0.287, 0.15, 0.045, 0.15, inset)
      }
      for (let i = 1; i <= n; i++) {
        const y = (h * (i - 0.4)) / n
        box(0, y, 0.098, 0.784, 0.048, 0.078, post, 'steel')
        box(0, y + 0.009, 0.144, 0.605, 0.04, 0.026, i === n || i % 4 === 0 ? grab : 0xcad4d1)
      }
      for (let i = 1; i < n - 1; i += 6) {
        for (const s of [-1, 1]) {
          const y = (h * (i + 0.1)) / n
          box(s * 0.108, y, 0.019, 0.28, 0.056, 0.026, grab, 'grain', 0, 0, -s * 0.47)
        }
      }
    })
  }
}

// A nautical radar face sized to the display atlas. No screen reveals
// player positions. Only fixed navigation markings are drawn.
export function radar(c) {
  c.fillStyle = '#071e2a'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#2b5a63'
  c.lineWidth = 1
  for (let i = 0; i <= 32; i++) {
    c.beginPath()
    c.moveTo(i * 16, 0)
    c.lineTo(i * 16, 256)
    if (i < 16) {
      c.moveTo(0, i * 16)
      c.lineTo(512, i * 16)
    }
    c.stroke()
  }
  c.strokeStyle = '#92cdbc'
  for (let i = 1; i <= 4; i++) {
    c.beginPath()
    c.arc(136, 128, i * 28, 0, 2 * Math.PI)
    c.stroke()
  }
  c.fillStyle = '#b6feed'
  c.font = 'bold 20px monospace'
  c.fillText('NAV  /  071°', 308, 37)
  c.font = '14px monospace'
  c.fillText('RANGE  12 NM', 314, 63)
  c.fillStyle = '#236461'
  c.beginPath()
  c.moveTo(136, 128)
  c.arc(136, 128, 111, -1.2, -0.62)
  c.fill()
  for (let i = 0; i < 13; i++) {
    c.fillStyle = i === 4 ? '#f9bc64' : '#4c9a92'
    c.fillRect(306 + i * 12, 164 - Math.sin(i * 0.65) * 27, 8, 43 + Math.sin(i * 0.65) * 27)
  }
  c.strokeStyle = '#d2fff5'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(136, 128)
  c.lineTo(227, 62)
  c.stroke()
  for (const [x, y] of [
    [217, 69],
    [136, 128],
    [78, 174],
    [123, 45],
    [202, 116],
  ]) {
    c.fillStyle = '#ffb23e'
    c.fillRect(x - 3, y - 3, 7, 7)
  }
  c.fillStyle = '#efbe7c'
  c.fillText('HDG 071    SOG 18', 307, 230)
}
