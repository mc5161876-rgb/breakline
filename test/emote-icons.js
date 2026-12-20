// Produce the wheel atlas with the same skinned rig and timelines as the locker.
import { writeFile } from 'node:fs/promises'
import { setup } from './browser.js'
const qa = await setup()
try {
  const page = await qa.tab()
  for (const [file, anchor, code] of [
    [
      'dance-menu',
      "const modal = document.getElementById('dance-room')",
      ';window.renderIcon = view.fittingRoom;',
    ],
    [
      'wardrobe-stage',
      'if (thumbnail) {',
      `
      scene.background.set(0)
      scene.overrideMaterial ??= new T.MeshBasicMaterial({color:0xffffff,toneMapped:false})
      wall.visible=floor.visible=stage.visible=lane.visible=false
      crew.traverse(o=>{if(o.isMesh && o.material.depthWrite===false)o.visible=false})
      renderer.shadowMap.enabled=false
    `,
    ],
  ])
    await page.route('**/' + file + '.js', async (route) => {
      const response = await route.fetch()
      const source = await response.text()
      if (!source.includes(anchor)) throw Error('Missing ' + anchor)
      await route.fulfill({ response, body: source.replace(anchor, anchor + code) })
    })
  await page.goto(qa.url + '/?emotes')
  await page.waitForSelector('#dance-room[open]')
  const data = await page.evaluate(async () => {
    const { emoteList } = await import('./emotes.js')
    const { readCosmetics } = await import('./cosmetics.js')
    const { wardrobe } = readCosmetics()
    const size = 128,
      width = 192
    const thumbnail = document.createElement('canvas'),
      atlas = document.createElement('canvas')
    thumbnail.width = thumbnail.height = width
    atlas.width = 12 * size
    atlas.height = 12 * size
    const ctx = thumbnail.getContext('2d', { willReadFrequently: true }),
      dest = atlas.getContext('2d')
    for (const [i, routine] of emoteList.entries()) {
      let best = -1
      for (const [f, angle] of i === 0
        ? [[0.4, 0.98]]
        : [
            [0.23, 0.35],
            [0.43, -0.6],
            [0.59, 0.2],
            [0.77, 0.76],
          ]) {
        const tick = routine.ticks * f
        window.renderIcon({
          area: thumbnail,
          wardrobe,
          routine,
          tick,
          angle,
          tilt: -0.58,
          zoom: 1,
          time: tick / 0.06,
          thumbnail,
        })
        const frame = ctx.getImageData(0, 0, width, width)
        const a = frame.data
        let x = width,
          y = width,
          r = 0,
          b = 0,
          n = 0
        for (let j = 0; j < a.length; j += 4) {
          const xx = (j / 4) % width,
            yy = Math.floor(j / 4 / width)
          if (a[j] > 50) {
            x = Math.min(x, xx)
            y = Math.min(y, yy)
            r = Math.max(r, xx)
            b = Math.max(b, yy)
            n++
          }
          a[j + 3] = a[j]
          a[j] = a[j + 1] = a[j + 2] = 255
        }
        if (!n) throw Error(routine.id)
        const w = r - x + 1,
          h = b - y + 1,
          scale = (size - 6) / Math.max(w, h)
        const score = n + 4 * w + 4 * h
        if (score < best) continue
        best = score
        ctx.putImageData(frame, 0, 0)
        const left = (i % 12) * size,
          top = Math.floor(i / 12) * size
        dest.clearRect(left, top, size, size)
        dest.drawImage(
          thumbnail,
          x,
          y,
          w,
          h,
          left + (size - w * scale) / 2,
          top + (size - h * scale) / 2,
          w * scale,
          h * scale,
        )
      }
    }
    return atlas.toDataURL()
  })
  await writeFile('public/emote-icons.png', Buffer.from(data.split(',')[1], 'base64'))
} finally {
  await qa.done()
}
