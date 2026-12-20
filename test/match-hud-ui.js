import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  // Exercise the real HUD with every item active, including states too
  // brief to measure reliably during a duel.
  await page.route('**/client.js', (route) =>
    route.fulfill({ body: '', contentType: 'text/javascript' }),
  )
  await page.goto(url)
  await page.waitForSelector('#startup', { state: 'detached' })
  assert.equal(await page.locator('link[href="./match-hud.css"]').count(), 1)
  await page.evaluate(async () => {
    const { gearHints, vitals } = await import('/vitals.js')
    const $ = (id) => document.getElementById(id)
    $('menu').hidden = true
    for (const id of ['hud', 'ammo', 'look', 'utilities']) $(id).hidden = false
    const draw = vitals()
    const values = {
      hp: '100',
      'mine-label': 'Hits',
      mine: '888',
      'other-label': 'Downs',
      theirs: '222',
      time: 'Practice',
      round: 'Solo',
      notice: 'Dummy  100 HP   /   T Move',
      'input-help': 'Free cursor  ·  WASD move  ·  ← ↑ ↓ → turn  ·  Esc menu',
      'ammo-count': '30 / 30',
      'reload-status': 'Wheel down Reload',
      utilities: 'Left Shift molotov    ·    Right Shift molotov',
    }
    for (const [id, text] of Object.entries(values)) $(id).textContent = text
    gearHints(
      $('look'),
      'Ballista  /  Bolt action  ·  X Silencer off',
      ['1 Primary', '2 Glock', 'Mouse 5 Butterfly', 'Page down Switchclaw', 'G Griddy', 'N Emotes'],
      [
        'R Reload',
        'Right click / Z 3× zoom',
        'I Inspect',
        'B Loadout',
        'Left Shift Hold to crouch',
      ],
    )
    draw({ hp: 100, armor: 200 }, { damage: 100 })
    $('bar').style.setProperty('--life', '100%')
    $('ammo-track').style.setProperty('--fill', 1)
    // The HUD normally appears well after the lobby loads its fonts.
    await Promise.all([
      document.fonts.load('700 14px Barlow'),
      document.fonts.load('italic 800 34px Barlow'),
    ])
    await document.fonts.ready
  })

  for (const [width, height] of [
    [320, 540],
    [375, 667],
    [470, 640],
    [471, 640],
    [510, 640],
    [511, 640],
    [540, 720],
    [568, 320],
    [640, 360],
    [641, 360],
    [700, 390],
    [800, 450],
    [801, 530],
    [820, 500],
    [821, 500],
    [920, 540],
    [1024, 600],
    [1100, 680],
    [1101, 680],
    [1280, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const issues = await page.evaluate(() => {
      const issues = []
      const occupied = []
      for (const id of [
        'score',
        'look',
        'shortcuts',
        'input-help',
        'notice',
        'health',
        'armor',
        'ammo',
        'utilities',
      ]) {
        const el = document.getElementById(id)
        const r = el.getBoundingClientRect()
        if (id === 'shortcuts' && innerWidth <= 820 && !r.width) continue
        if (
          !r.width ||
          !r.height ||
          r.x < 0 ||
          r.y < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight
        )
          issues.push(id + ' out of bounds')
        if (
          r.left < innerWidth / 2 &&
          r.right > innerWidth / 2 &&
          r.top < innerHeight / 2 + 28 &&
          r.bottom > innerHeight / 2 - 28
        )
          issues.push(id + ' obstructs center')
        for (const [other, rect] of occupied) {
          if (id === 'armor' && other === 'health') continue
          if (r.x < rect.right && r.right > rect.x && r.y < rect.bottom && r.bottom > rect.y)
            issues.push(other + ' overlaps ' + id)
        }
        occupied.push([id, r])
      }
      for (const id of ['score', 'time', 'ammo-count', 'reload-status', 'look', 'utilities']) {
        const el = document.getElementById(id)
        if (el.scrollWidth > el.clientWidth + 1) issues.push(id + ' text overflows')
      }
      // A label orphaned on the next line passes ordinary overflow checks.
      const hints = [...document.querySelectorAll('#look > span')]
      for (const name of ['Mouse 5 Butterfly', 'Page down Switchclaw']) {
        const hint = hints.find((el) => el.textContent === name)
        if (!hint) issues.push('missing ' + name)
        else if (innerWidth >= 640) {
          const range = new Range()
          range.selectNodeContents(hint)
          if (range.getClientRects().length !== 1) issues.push('split ' + name)
        }
      }
      return issues
    })
    assert.deepEqual(issues, [], width + ' × ' + height)
  }
  console.log('HUD stays inside the viewport with clear sight lines and no overlapping controls.')
} finally {
  await done()
}
