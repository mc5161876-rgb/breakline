import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const p = await tab(1280, 720)
  p.setDefaultTimeout(9000)
  let state
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const message = JSON.parse(payload)
      if (message.type === 'state') state = message
    }),
  )
  await p.addInitScript(() => {
    window.played = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context.state === 'running') window.played++
      return start.apply(this, args)
    }
  })
  await p.goto(url + '/?practice')
  const wait = async (test) => {
    const until = Date.now() + 8000
    while (!test()) {
      if (Date.now() > until) throw Error('Timed out waiting for ' + test)
      await p.waitForTimeout(24)
    }
  }
  const press = (key) => p.keyboard.press(key)
  await p.waitForSelector('#practice:visible')
  await press('p')
  await p.waitForSelector('#hud:visible')
  await wait(() => state?.practice?.mode === 'still')
  assert.equal(await p.innerText('#ammo-count'), '25 / 25')
  await press('b')
  await press('3')
  await press('Enter')
  await p.waitForFunction(() => document.querySelector('#ammo-count').textContent === '5 / 5')
  await p.waitForFunction(() => Number(document.querySelector('#aim').dataset.bloom) >= 10)
  await press('z')
  await p.waitForFunction(() => document.querySelector('#aim').dataset.bloom === '0')
  const samples = () => p.evaluate(() => window.played)
  const before = await samples()
  await p.keyboard.down('j')
  await wait(() => state.practice.downs === 1)
  assert.equal(state.practice.target.hp, 0)
  assert.equal(state.players[1].hp, 100)
  assert.deepEqual(state.scores, [0, 0])
  assert.equal(state.phase, 'warmup')
  await p.waitForSelector('#ammo[data-cycling=true]')
  await wait(() => state.practice.target.hp === 100 && state.players[0].cycle === 0)
  await p.waitForTimeout(200)
  await p.keyboard.up('j')
  assert.equal(state.players[0].shot, 1)
  assert.equal(state.practice.lastHit.damage, 100)
  await p.waitForFunction(() => document.getElementById('time').textContent === 'PRACTICE')
  await press('z')
  assert.equal(await p.innerText('#ammo-count'), '4 / 5')
  assert((await samples()) >= before + 3, 'shot, hit and cycle played')
  await press('t')
  await wait(() => state.practice.target.x > -1)
  await press('t')
  await wait(() => state.practice.mode === 'still')
  assert.equal(state.practice.target.x, -2)
  await p.keyboard.down('ArrowLeft')
  await wait(() => state.players[0].yaw > 0.1)
  await p.keyboard.up('ArrowLeft')
  await press('3')
  await wait(() => state.players[0].knife)
  await press('j')
  await wait(() => state.players[0].swing > 0)
  await press('6')
  await wait(() => state.players[0].karambit)
  await press('i')
  await p.waitForTimeout(450)
  await press('j')
  await wait(() => state.players[0].swing > 0)
  assert.equal(state.players[0].shot, 1)
  assert.equal(state.players[0].ammo, 4)
  await press('q')
  await wait(() => !state.players[0].knife)
  assert.equal(await p.getAttribute('#world', 'data-look'), 'Ridge')
  await press('q')
  await wait(() => state.players[0].karambit)
  await press('b')
  await press('1')
  await press('Enter')
  await wait(() => !state.players[0].knife)
  assert.equal(state.players[0].ammo, 25)
  // Compare the foreground transform while running, separate from movement
  // of the map camera. Verify restrained motion, exact return and accessibility.
  await p.evaluate(async () => {
    const { Scene } = await import('/three.js')
    const after = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (...args) {
      if (this.getObjectByName('Left'))
        window.foreground = this.getObjectByName('Ember').matrixWorld.toArray()
      after.apply(this, args)
    }
  })
  // Wait for the swap back from the karambit to finish before comparing running.
  await p.waitForFunction(() => window.foreground?.[13] === -1.49)
  const still = await p.evaluate(() => window.foreground)
  await p.keyboard.down('d')
  await wait(() => Math.hypot(state.players[0].vx, state.players[0].vz) > 5)
  await p.waitForTimeout(150)
  const moving = await p.evaluate(() => window.foreground)
  assert.notDeepEqual(moving, still)
  assert(Math.abs(moving[13] - still[13]) < 0.32, 'Hands should stay inside a subtle range')
  await p.keyboard.up('d')
  await p.waitForFunction((old) => window.foreground.every((v, i) => v === old[i]), still)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.keyboard.down('a')
  await wait(() => state.players[0].vx < -5)
  assert.deepEqual(await p.evaluate(() => window.foreground), still)
  await p.keyboard.up('a')
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  console.log('Moving foreground, settled pose and reduced motion passed')
  console.log(
    'Keyboard-only practice, dummy hits, respawn and movement, both swings, Q restore and sound passed',
  )
  await press('Escape')
  await p.waitForSelector('#menu:visible')
  await p.click('#mute')
  assert.equal(await p.innerText('#level'), 'Muted')
  const muted = await samples()
  await p.click('#action')
  await p.waitForSelector('#hud:visible')
  await press('j')
  await wait(() => state.players[0].shot === 2)
  await p.waitForTimeout(100)
  assert.equal(await samples(), muted)
  const guest = await tab(960, 600)
  await guest.goto(await p.inputValue('#link'))
  await wait(() => state.phase === 'ready')
  assert.equal(state.practice, null)
  assert.deepEqual(state.scores, [0, 0])
  assert.equal(state.players[0].ammo, 25)
  assert.equal(state.players[0].recoil, 0)
  await guest.waitForFunction(
    () => document.querySelector('#title').textContent === 'Two connected',
  )
  assert(await guest.isHidden('#practice'))
  console.log('Muted gameplay and automatic transition to a clean two-player room passed')
} finally {
  await done()
}
