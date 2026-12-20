import * as T from './three.js'
import { armDirection } from './arm-direction.js'
import { tether } from './blade-chain.js'
import { griddy, griddyDistance, travelFraction } from './emotes.js'
import { resetMechanism } from './blade-collection.js'
import { animateFinish, paintGun } from './gun-finish.js'
import { resetMagazine } from './reload-grip.js'
import { highHat, paintFor, rigIndex } from './wardrobe.js'

// The fitting room shares the game renderer, rig, lighting environment and
// materials. A dedicated skeleton keeps a paused room and its replay intact.
function decal(draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  draw(canvas.getContext('2d'))
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function backdrop(g) {
  const glow = g.createRadialGradient(512, 515, 28, 512, 512, 570)
  glow.addColorStop(0, '#758790')
  glow.addColorStop(0.28, '#455966')
  glow.addColorStop(0.6, '#1d3440')
  glow.addColorStop(1, '#0a161d')
  g.fillStyle = glow
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 12; i++) {
    const x = 28 + i * 88
    g.fillStyle = '#10243340'
    g.fillRect(x, 0, 1.2, 1024)
    g.fillStyle = '#bed7df18'
    g.fillRect(x + 1, 0, 1, 1024)
  }
  for (let i = 0; i < 8; i++) {
    const y = 72 + i * 128
    g.fillStyle = '#14334250'
    g.fillRect(0, y, 1024, 1)
    for (let x = 28; x < 1024; x += 88) {
      g.fillRect(x - 5, y - 5, 1.6, 1.6)
      g.fillRect(x + 5, y - 5, 1.6, 1.6)
      g.fillRect(x - 5, y + 5, 1.6, 1.6)
      g.fillRect(x + 5, y + 5, 1.6, 1.6)
    }
  }
  for (const s of [-1, 1]) {
    const x = 512 + s * 247
    for (let i = 0; i < 2; i++) {
      g.shadowColor = '#a7efff'
      g.shadowBlur = 20
      g.fillStyle = '#96dee59a'
      g.fillRect(x + s * i * 8, 316, 2, 394)
      g.shadowBlur = 0
    }
  }
}

function deck(g) {
  const glow = g.createRadialGradient(512, 512, 0, 512, 512, 600)
  glow.addColorStop(0, '#668190')
  glow.addColorStop(1, '#223946')
  g.fillStyle = glow
  g.fillRect(0, 0, 1024, 1024)
  g.translate(512, 512)
  for (const [r, size, color] of [
    [310, 4, '#273944'],
    [314, 2, '#7293a0'],
    [421, 4, '#9cb7bd'],
    [472, 8, '#152932'],
    [484, 3, '#80a1a7'],
  ]) {
    g.strokeStyle = color
    g.lineWidth = size
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.stroke()
  }
  for (let i = 0; i < 120; i++) {
    g.rotate(Math.PI / 60)
    g.fillStyle = i % 10 ? '#6c8994' : '#bed4cf'
    g.fillRect(-2, 429, 4, i % 10 ? 17 : 32)
    if (i % 30 === 0) {
      g.fillStyle = '#d9ed7c'
      g.fillRect(-37, 397, 74, 8)
      for (let k = -1; k <= 1; k++) g.fillRect(k * 16 - 4, 353, 9, 29)
    }
  }
}

function chainedPair(first) {
  // Show the complete matching set and the hanging chain on the turntable.
  // These are studio copies. Live hand sockets keep their own link dynamics.
  const second = first.clone()
  const group = new T.Group()
  const { chain, hang } = tether()
  group.add(first, second, chain)
  first.position.y = 0.73
  second.position.y = -0.73
  second.rotation.z = Math.PI
  const eyelet = (blade) => blade.localToWorld(new T.Vector3(0, 0, -0.299))
  hang(eyelet(first), eyelet(second), 4, 0.05)
  chain.computeBoundingBox()
  group.name = first.name
  return group
}

function pairedShears(model) {
  // Fan out the matching blades so both edges and each ring stay visible
  // through a full rotation. Only the studio copies leave their sockets.
  for (const hook of [false, true]) {
    const half = model.getObjectByName(hook ? 'Shear hook' : 'Shear long')
    half.visible = true
    half.rotation.set(hook ? 0.157 : -0.157, 0, hook ? Math.PI : 0, 'XYZ')
    half.position.set(0, hook ? -0.59 : 0.59, 0)
  }
}

// Only include the displayed assembly. The hidden silencer and unfired
// shell must not push the stock or muzzle beyond the center of the stage.
function displayCopy(source) {
  let model = resetMechanism(source.clone())
  model.position.set(0, 0, 0)
  model.rotation.set(0, 0, 0)
  model.scale.setScalar(1)
  model.visible = true
  resetMagazine(model)
  for (const [name, prop] of [
    ['_Slide', 'position'],
    ['_Pump', 'position'],
  ])
    model.getObjectByName(model.name + name)?.[prop].set(0, 0, 0)
  for (const id of ['_End', '_Shell']) {
    const part = model.getObjectByName(model.name + id)
    if (part) part.visible = false
  }
  if (source.name === 'Undertow') model = chainedPair(model)
  if (source.name === 'Shear') pairedShears(model)
  model.updateMatrixWorld(true)
  const box = new T.Box3()
  model.traverseVisible((o) => {
    if (!o.isMesh) return
    const bounds = o.isInstancedMesh ? o : o.geometry
    if (!bounds.boundingBox) bounds.computeBoundingBox()
    box.union(bounds.boundingBox.clone().applyMatrix4(o.matrixWorld))
  })
  const size = box.getSize(new T.Vector3())
  const pivot = new T.Group()
  pivot.add(model)
  model.position.copy(box.getCenter(new T.Vector3())).negate()
  pivot.scale.setScalar(1.75 / Math.max(size.z, size.y))
  return { pivot, model, tall: Math.min(1.75, size.y * pivot.scale.y) }
}

// Ease the elbows outward to clear the holster, then let the forearms
// hang slightly forward so the cuffs and gloves remain visible.
function displayArms(body, rig) {
  const weapon = body.getObjectByName('RivalLooks')
  const bend = new T.Quaternion()
  const arms = [-1, 1].map((side) => {
    const { upper, lower, point } = armDirection(body, rig, side)
    const pose = () => [upper.quaternion.clone(), lower.quaternion.clone()]
    upper.rotation.set(-0.53, 0, 0)
    lower.rotation.set(0, 0, 0)
    const ready = pose()
    point(0.205 * side, -0.22, 0.02, 0.05 * side, -0.32, -0.05)
    const hip = pose()
    // Turn the palm inward around the forearm, leaving the elbow in
    // place. A long coat needs a little more room at the waist.
    const hanging = (wide) => {
      const x = side * (wide ? 0.005 : -0.014)
      const y = wide ? -0.28 : -0.29
      const z = wide ? -0.149 : side < 0 ? -0.143 : -0.096
      point(side * (wide ? 0.157 : 0.092), -0.293, side < 0 ? 0.018 : 0.055, x, y, z)
      if (side < 0) {
        const axis = new T.Vector3(x, y, z)
          .normalize()
          .applyQuaternion(upper.quaternion.clone().invert())
        lower.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis, 0.89))
      }
      return pose()
    }
    const rest = hanging(false)
    const bulky = hanging(true)
    return (amount, wide) => {
      const u = T.MathUtils.smoothstep(amount, side < 0 ? 0 : 0.06, side < 0 ? 0.93 : 1)
      for (let i = 0; i < 2; i++) {
        const q = (i ? lower : upper).quaternion
        bend.slerpQuaternions(hip[i], wide ? bulky[i] : rest[i], u)
        q.slerpQuaternions(ready[i], hip[i], u).slerp(bend, u)
      }
    }
  })
  return (amount, wide) => {
    weapon.visible = amount < 0.12
    for (const turn of arms) turn(amount, wide)
  }
}

export function wardrobeStage(renderer, assets, actor) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x0a161d)
  scene.environment = assets.environment
  scene.environmentIntensity = 0.53
  const crew = new T.Group(),
    props = new T.Group()
  const draw = actor(crew, assets, 0)
  const poses = []
  const camera = new T.PerspectiveCamera(30, 1, 0.035, 55)
  const ambient = new T.HemisphereLight(0xe4f4ff, 0xb8b3b0, 0.97)
  const key = new T.DirectionalLight(0xfff2e0, 2.22)
  key.position.set(3.45, 4.65, 2.32)
  key.target.position.set(0, 1, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, {
    left: -1.6,
    right: 1.6,
    bottom: -1.6,
    top: 1.6,
    near: 0.2,
    far: 14,
  })
  key.shadow.normalBias = 0.0035
  key.shadow.bias = -0.00014
  const rim = new T.DirectionalLight(0x9ae8ff, 2.86)
  rim.position.set(-2, 2, -3)
  const side = new T.DirectionalLight(0xffb076, 1.12)
  side.position.set(3, 0.85, -2.4)
  const wall = new T.Mesh(
    new T.PlaneGeometry(11, 10),
    new T.MeshBasicMaterial({ map: decal(backdrop) }),
  )
  wall.position.set(0, 1, -4.8)
  const floor = new T.Mesh(
    new T.PlaneGeometry(25, 25),
    new T.MeshStandardMaterial({ color: 0x17232c, roughness: 0.84 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.023
  floor.receiveShadow = true
  const stage = new T.Mesh(
    new T.CircleGeometry(1.05, 96),
    new T.MeshStandardMaterial({ map: decal(deck), roughness: 0.61, metalness: 0.18 }),
  )
  stage.rotation.x = -Math.PI / 2
  stage.position.y = -0.001
  stage.receiveShadow = true
  scene.add(ambient, key, key.target, rim, side, wall, floor, stage, crew, props)
  // The same actor and draw path are used in play, fitting and clip review.
  // A second rig is allocated only for synchronized side-by-side review.
  const second = new T.Group()
  const lane = new T.Group()
  let partner
  scene.add(second, lane)
  function runway() {
    const markings = new T.InstancedMesh(
      new T.PlaneGeometry(0.16, 0.024),
      new T.MeshBasicMaterial({ color: 0x90aebb }),
      100,
    )
    const matrix = new T.Matrix4().makeRotationX(-Math.PI / 2)
    for (let i = 0; i < 100; i++)
      markings.setMatrixAt(
        i,
        matrix.setPosition((i % 2 ? 1 : -1) * 0.85, -0.002, Math.floor(i / 2) * 0.5 - 12.5),
      )
    lane.add(markings)
  }
  const stock = new Map()
  let item, lastPaint, lastModel
  return function render({
    area,
    wardrobe,
    style,
    seat = 0,
    itemId,
    gun,
    angle,
    tilt,
    zoom,
    time,
    portrait,
    routine,
    swing,
    tick,
    companion,
    thumbnail,
    relaxed = 0,
  }) {
    if (!area.width || !area.height) return
    const aspect = area.width / area.height
    const rig = rigIndex(wardrobe, seat)
    const phase = time * 0.0014
    let center, height
    second.visible = !!companion
    lane.visible = false
    stage.scale.setScalar(companion ? 1.86 : 1)
    props.visible = !!itemId
    crew.visible = !itemId
    stage.visible = floor.visible = !itemId && !portrait
    if (itemId) {
      if (!stock.has(itemId)) stock.set(itemId, displayCopy(assets.props.getObjectByName(itemId)))
      item = stock.get(itemId)
      if (item.model !== lastModel) {
        props.clear()
        props.add(item.pivot)
      }
      const finish = paintFor(wardrobe, itemId)
      if (gun && (item.model !== lastModel || finish !== lastPaint)) {
        paintGun(item.model, finish)
        lastPaint = finish
      }
      if (gun) animateFinish(item.model, time, 0, 1, 0)
      lastModel = item.model
      center = 1.32
      props.position.y = center + 0.012 * Math.sin(phase)
      props.rotation.set(tilt, Math.PI / 2 + angle, itemId === 'Shear' ? 0 : 0.083, 'ZXY')
      height = Math.max(2.05 / aspect, item.tall * 1.36, 1.05) / zoom
    } else if (swing) {
      // The same dressed actor, sockets, chain and elbows as a match.
      // Keep one upper-body frame through all four cuts and every seek.
      draw(
        {
          x: 0,
          y: 0,
          z: 0,
          seat: rig,
          on: true,
          hp: 100,
          preview: true,
          gait: 0,
          yaw: Math.PI + angle,
          pitch: -0.04,
          knife: true,
          karambit: swing.curved,
          swingProgress: swing.progress,
          swingReverse: swing.reverse,
          appearance: { blade: swing.id, ring: swing.id, wardrobe },
        },
        time,
      )
      // Size for the outermost tip at any rotation. The sabre finishes
      // below the knee, while shorter blades can stay tight on the grips.
      const sword = swing.id === 'Sabre'
      const long = swing.id === 'Machete' || swing.id === 'Crescent'
      const crest = highHat(wardrobe) ? 0.08 : 0
      center = (sword ? 1.015 : long ? 1.12 : 1.265) + crest / 2
      height = Math.max(
        (sword ? 2.03 : long ? 1.78 : 1.56) + crest,
        (sword ? 2.64 : long ? 2.44 : 1.91) / aspect,
      )
    } else if (routine) {
      const forward =
        routine === griddy
          ? griddyDistance(tick)
          : routine.travel
            ? routine.travel * travelFraction(routine, tick)
            : 0
      const across = routine.sideTravel ? routine.sideTravel * travelFraction(routine, tick) : 0
      lane.visible = !!(routine.travel || routine.sideTravel || routine === griddy)
      if (lane.visible) {
        if (!lane.children.length) runway()
        lane.rotation.y = angle
        lane.position.set(0, 0, 0)
        lane.translateZ(-(forward % 0.5))
        lane.translateX(across % 0.5)
        stage.visible = false
      }
      const stance = {
        x: companion ? -0.94 : 0,
        y: 0,
        z: 0,
        on: true,
        hp: 100,
        preview: true,
        gait: 0,
        emote: routine.id,
        emoteTick: tick,
        seat: rig,
        yaw: Math.PI + angle,
        pitch: 0,
        swingProgress: 1,
        reloadProgress: 1,
        cycleProgress: 1,
        appearance: { style: 'Delta', wardrobe },
      }
      draw(stance, time)
      if (companion) {
        partner ??= actor(second, assets, 1)
        partner(
          {
            ...stance,
            x: 0.94,
            seat: 1,
            yaw: Math.PI + companion.angle,
            emote: companion.id ?? routine.id,
            emoteTick: companion.tick ?? tick,
            appearance: { style: 'Delta', wardrobe: companion.wardrobe },
          },
          time,
        )
      }
      // Fit the whole phrase, including wide sweeps in a tall window.
      // Use one camera distance per routine so the view holds through
      // a jump and the landing feels like a change in height.
      const leap = !companion && routine.frames?.some((frame) => frame[2] < -12)
      const reach = leap ? 2.96 : companion || routine.special === 'handstand' ? 2.86 : 2.7
      center = leap ? 1.1 : 1.02
      height = Math.max(reach, (companion ? 4.48 : 2.68) / aspect) / zoom
    } else {
      const stance = {
        x: 0,
        y: 0,
        z: 0,
        vy: 0,
        seat: rig,
        on: true,
        hp: 100,
        preview: true,
        gait: 0,
        yaw: Math.PI + angle,
        pitch: 0.02 + 0.016 * Math.sin(phase),
        appearance: { style, wardrobe },
      }
      draw(stance, time)
      poses[rig] ??= displayArms(crew, rig)
      poses[rig](relaxed, wardrobe.role === 'Claus' || wardrobe.role === 'Toymaker')
      // Keep high hats and tied hair inside the crop while shorter-haired
      // faces remain large enough to recognize on a three-column card.
      const shell = wardrobe.role && crew.getObjectByName(rig ? 'Flint' : 'Harbor')
      const above = highHat(wardrobe)
        ? 0.13
        : shell
          ? Math.max(0, (shell.geometry.boundingBox?.max.y ?? 1.81) - 1.81)
          : 0
      if (portrait === 'outfit') {
        // The swim and forest outfits carry most of the dye below the belt.
        const lower = wardrobe.role === 'Tracker' || wardrobe.role === 'Swimmer'
        center = lower ? 0.94 : 1.175
        height = 0.78
      } else if (portrait) {
        center = shell ? 1.532 + above * 0.68 : 1.572
        height = shell ? 0.744 + above * 0.84 : 0.603
      } else {
        // As the camera approaches, slide toward the brow, including
        // the extra height of plumes and crowns at the closest setting.
        center = 0.923 + above * 0.5 + (0.906 + above * 0.5) * (1 - 1 / zoom)
        height = Math.max(2.06 + above, 1.68 / aspect) / zoom
      }
    }
    const distance = height / (2 * Math.tan((camera.fov * Math.PI) / 360))
    camera.position.set(
      0,
      center + (itemId || portrait ? 0 : distance * 0.126 + tilt * 0.45),
      distance,
    )
    camera.lookAt(0, center, 0)
    if (thumbnail) {
      // Draw the exact kit on the existing renderer once per slot edit.
      // No separate WebGL context, image in local storage or network upload.
      const canvas = renderer.domElement
      const width = Math.min(canvas.width, thumbnail.width)
      const height = Math.min(canvas.height, thumbnail.height)
      const viewport = renderer.getViewport(new T.Vector4())
      const ratio = renderer.getPixelRatio()
      camera.clearViewOffset()
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      renderer.setViewport(0, 0, width / ratio, height / ratio)
      try {
        renderer.shadowMap.needsUpdate = true
        renderer.clear()
        renderer.render(scene, camera)
        thumbnail
          .getContext('2d')
          .drawImage(
            canvas,
            0,
            canvas.height - height,
            width,
            height,
            0,
            0,
            thumbnail.width,
            thumbnail.height,
          )
      } finally {
        renderer.setViewport(viewport)
      }
      return
    }
    // Keep the face clear of the upper-left title even in narrow landscape
    // windows. Give the studio wall enough width on ultrawide displays.
    const shift =
      itemId || portrait || routine || swing ? 0 : Math.min(area.width * 0.09, area.height * 0.075)
    wall.scale.x = Math.max(1, ((distance + 4.8) * 0.64 * (innerWidth / area.height)) / 11)
    camera.setViewOffset(
      area.width,
      area.height,
      -area.left - shift,
      -area.top,
      innerWidth,
      innerHeight,
    )
    renderer.info.reset()
    renderer.shadowMap.needsUpdate = true
    renderer.clear()
    renderer.render(scene, camera)
  }
}
