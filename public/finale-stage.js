import * as T from './three.js'
import { dress } from './outfit.js'
import { champion } from './champion.js'
import { clownSuit } from './clown-suit.js'
import { winnerDance } from './winner-dance.js'
import { highHat, rigIndex } from './wardrobe.js'
import { squeezes } from './finale.js'

// Reuse the game renderer and lighting probe. Keep two independent copies
// of each rig, even when both players picked the same base character.
export function finaleStage(renderer, assets) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(29, 1, 0.02, 30)
  scene.environment = assets.environment
  scene.environmentIntensity = 0.35
  scene.add(new T.HemisphereLight(0xe4f5ff, 0xe5bb8c, 1.03))
  const light = (color, intensity, x, y, z) => {
    const beam = new T.DirectionalLight(color, intensity)
    beam.position.set(x, y, z)
    scene.add(beam)
  }
  light(0xfff6db, 1.78, 3.3, 4, 3)
  light(0xb9daff, 0.88, -3, 2, 1)
  light(0xffe0b6, 3, -2, 2, -3)
  const plate = document.createElement('canvas')
  plate.width = 512
  plate.height = 288
  const ink = plate.getContext('2d')
  const photo = new T.CanvasTexture(plate)
  photo.colorSpace = T.SRGBColorSpace
  scene.background = photo
  const shade = document.createElement('canvas')
  shade.width = shade.height = 256
  const c = shade.getContext('2d')
  function contact(x, z, w, h, alpha) {
    c.save()
    c.translate(128 * (1 + x / 1.1), 128 * (1 + z / 0.94))
    c.scale(w / 1.1, h / 0.94)
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, 128)
    fade.addColorStop(0, '#010408')
    fade.addColorStop(0.42, '#010408bb')
    fade.addColorStop(1, '#01040800')
    c.fillStyle = fade
    c.globalAlpha = alpha
    c.fillRect(-128, -128, 256, 256)
    c.restore()
  }
  // The front boot plants slightly ahead of the rear one. Project their
  // footprints onto the same ground plane throughout the camera move.
  contact(0, -0.08, 1.06, 0.81, 0.61)
  contact(-0.185, -0.056, 0.188, 0.362, 0.92)
  contact(0.185, 0.155, 0.188, 0.362, 0.92)
  const footprint = new T.CanvasTexture(shade)
  footprint.colorSpace = T.SRGBColorSpace
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.2, 1.88),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: footprint,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const below = matchMedia('(max-aspect-ratio: 3/2), (max-width: 720px)')
  const streamers = paper(scene)
  const pool = new Map()
  function mannequin(kit, seat, winning, bot) {
    const rig = rigIndex(kit, seat)
    const key = rig + (winning ? 2 : 0) + (bot ? 4 : 0)
    if (!pool.has(key)) {
      const body = assets.cloneMember(rig)
      if (bot && winning) champion(body, true)
      const animate = winning ? winnerDance(body, rig) : clownSuit(body, rig)
      body.visible = false
      scene.add(body)
      pool.set(key, { body, animate, nose: body.getObjectByName('Rubber nose') })
    }
    const item = pool.get(key)
    if (!bot) dress(item.body, winning ? kit : { ...kit, head: 'Standard', vest: 'Standard' })
    return item
  }
  let current, actors
  function start(cast) {
    current = cast
    const { winner, loser } = cast
    actors = [
      mannequin(winner.kit, winner.seat, true, winner.bot),
      mannequin(loser.kit, loser.seat, false, loser.bot),
    ]
    ink.setTransform(1, 0, 0, 1, 0, 0)
    ink.fillStyle = '#091620'
    ink.fillRect(0, 0, 512, 288)
    ink.filter = 'blur(3.5px)'
    ink.drawImage(renderer.domElement, -18, -10, 548, 308)
    ink.filter = 'none'
    const gradient = ink.createRadialGradient(256, 123, 34, 256, 123, 294)
    gradient.addColorStop(0, '#0a19278c')
    gradient.addColorStop(0.67, '#061121c7')
    gradient.addColorStop(1, '#030815ec')
    ink.fillStyle = gradient
    ink.fillRect(0, 0, 512, 288)
    photo.needsUpdate = true
  }
  const center = new T.Vector3()
  return (cast, { winning, t, reduced }) => {
    if (current !== cast) start(cast)
    const actor = actors[winning ? 0 : 1]
    for (const obj of pool.values()) obj.body.visible = obj === actor
    const aspect = renderer.domElement.width / renderer.domElement.height
    const compact = 1 - T.MathUtils.smoothstep(aspect, 1, 1.7)
    actor.animate(t, reduced, compact)
    shadow.visible = winning
    shadow.material.opacity = 1 - 0.74 * T.MathUtils.smoothstep(actor.body.position.y, 0, 0.43)
    streamers(winning, t, reduced)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const tall = aspect < 1
    const u = reduced ? 1 : T.MathUtils.smoothstep(t, 0, winning ? 1.16 : 0.23)
    if (winning) {
      const swing = reduced ? 0 : 0.44 - 0.86 * T.MathUtils.smoothstep(t, 0.01, 2.14)
      // When the plate moves below the player, leave space for landed boots.
      // On narrow screens both gloves also need to clear the upper scoreboard.
      const centered = below.matches
      const narrow = 1 - T.MathUtils.smoothstep(aspect, 1.24, 1.46)
      const clearance = highHat(cast.winner.kit) ? 0.48 : 0
      const distance = centered
        ? 6.9 + (1.76 + clearance) * narrow - (0.52 + 0.47 * narrow) * u
        : 6.44 - 0.62 * u
      camera.position.set(swing, 1.28, Math.max(distance, 3.62 / aspect))
      camera.lookAt(0, centered ? 0.92 + 0.2 * narrow : 1.045, 0)
    } else {
      const drift = reduced ? 0 : 0.15 * T.MathUtils.smoothstep(t, 0.46, 1.62)
      // Follow part of the bow on phones to leave room for both hands.
      const x = compact * 0.58 * actor.nose.getWorldPosition(center).x
      camera.position.set(
        x + 0.068 * (1 - u),
        1.56,
        Math.max(2.45 + 0.48 * (1 - u) - drift, 2.31 / aspect),
      )
      camera.lookAt(x, tall ? 1.44 : 1.47, 0)
    }
    renderer.info.reset()
    renderer.clear()
    renderer.render(scene, camera)
  }
}

function paper(scene) {
  const colors = [
    0xf43647, 0xff6210, 0xffb900, 0xffdb3b, 0x25c98b, 0x00bad8, 0x227df0, 0x9140da, 0xf5369b,
  ]
  const obj = new T.Object3D()
  let seed = 401
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const stream = new T.InstancedMesh(
    new T.BoxGeometry(0.014, 0.033, 0.002),
    new T.MeshStandardMaterial({ roughness: 0.51, metalness: 0.22 }),
    128,
  )
  stream.frustumCulled = false
  stream.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(stream)
  const particles = Array.from({ length: stream.count }, (_, i) => {
    stream.setColorAt(i, new T.Color(colors[i % colors.length]))
    return {
      s: i % 2 ? 1 : -1,
      x: rnd() * 0.56,
      y: 1.15 + rnd() * 0.41,
      z: rnd() * 0.8 - 0.52,
      b: rnd() * 5,
      drift: 0.2 + rnd() * 0.94,
      vy: 1.1 + rnd() * 2.45,
      phase: rnd(),
    }
  })
  const hidden = new T.Matrix4().makeTranslation(0, -10, 0)
  return (won, t, reduced) => {
    stream.visible = !reduced
    if (reduced) return
    let visible = false
    particles.forEach(({ s, x, y, z, b, drift, vy, phase }, i) => {
      // The winner gets two jets on takeoff. For the runner-up reserve
      // some of this same batch for two smaller pops on the horn beats.
      const accent = !won && i >= 88
      const launch = won ? 0.29 : accent ? squeezes[Number(i >= 108)] : 0
      const a = t - launch - phase * (accent ? 0.058 : 0.16)
      if (a < 0) return stream.setMatrixAt(i, hidden)
      const lift = won ? vy * 1.46 : accent ? 0.68 + vy * 0.4 : vy
      const start = won ? y - 0.66 : accent ? 1.5 + x * 0.14 : y
      // Let the paper flutter down at terminal speed after its arc.
      const drag = Math.max(0, 5.9 * a - lift - 2.45)
      const height = start + lift * a - 2.95 * a * a + (drag * drag) / 11.8
      if (height < 0.02) return stream.setMatrixAt(i, hidden)
      const fan = won
        ? 0.4 + x * 0.81 + ((drift - 0.38) * a) / (0.61 + 0.35 * a)
        : accent
          ? 0.24 + x * 0.19 + drift * a * 0.91
          : 0.16 + x * 0.91 + drift * a * 0.48
      obj.scale.setScalar(won ? 1.94 : 1)
      obj.position.set(
        s * fan + 0.049 * Math.sin(b + 7 * a),
        height,
        z + 0.04 * Math.sin(b + a * 7) - (accent ? 0.36 : 0),
      )
      obj.rotation.set(b + 6 * a + 0.45 * Math.sin(13 * a + b), 3 * b + 8 * a, 2 * b + 5 * a)
      obj.updateMatrix()
      stream.setMatrixAt(i, obj.matrix)
      visible = true
    })
    stream.visible = visible
    stream.instanceMatrix.needsUpdate = true
  }
}
