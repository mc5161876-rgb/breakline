import { assetUrl } from './asset-url.js'
import { prepareDetail, actorDetail, detailBudget } from './actor-detail.js'
import { arenaShadows } from './arena-shadow.js'
import { eye } from './arena.js'
import { barrier, wallMask } from './gear-cover.js'
import { practiceScreen } from './practice-screen.js'
import { isEmote } from './emotes.js'
import { followDancer, visibleToDancer } from './emote-camera.js'
import { vaultFX } from './vault-fx.js'
import { infectedFX } from './infected-fx.js'
import { squad } from './squad.js'
import { rigIndex } from './wardrobe.js'
import { tempestMuzzle } from './tempest.js'
import { muzzle } from './deagle.js'
import { botVision } from './bot-vision.js'
import { finaleStage } from './finale-stage.js'
import { champion } from './champion.js'
import { impactFX } from './impact-fx.js'
import { utilityFX } from './utility-fx.js'
import { flagMarker } from './flag-marker.js'
import { armorMarker } from './armor-marker.js'
import * as T from './three.js'
import { maps } from './maps.js'
import { buildLandscape } from './landscape.js'
import { fov } from './views.js'
import { verticalField, magnification } from './focus.js'

const unit = new T.BoxGeometry()
const mats = new Map()
function mat(color) {
  if (color.isMaterial) return color
  if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.86 }))
  return mats.get(color)
}
function block(parent, x, y, z, w, h, d, color, geo = unit) {
  const o = new T.Mesh(geo, mat(color))
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.castShadow = true
  o.receiveShadow = true
  parent.add(o)
  return o
}
export async function loadCenter() {
  const { GLTFLoader } = await import('./GLTFLoader.js')
  const model = (await new GLTFLoader().loadAsync(assetUrl('./center.glb'))).scene
  model.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = true
    m.material.map.anisotropy = 4
  })
  return model
}
function avatar(scene, body, seat = 1) {
  scene.add(body)
  const dark = 0x23323a,
    red = seat % 2 ? 0xe83f26 : 0x2097c1
  const legs = []
  for (const s of [-1, 1]) {
    legs.push(block(body, s * 0.17, 0.43, 0, 0.25, 0.85, 0.3, dark))
    block(body, s * 0.322, 1.23, -0.15, 0.19, 0.24, 0.48, red)
  }
  block(body, 0, 1.09, 0, 0.54, 0.67, 0.4, red)
  block(body, 0, 1.38, 0, 0.52, 0.08, 0.42, 0xffebbf)
  block(body, 0, 1.64, 0, 0.4, 0.4, 0.42, dark, new T.SphereGeometry(0.54, 12, 10))
  block(body, 0, 1.65, -0.163, 0.37, 0.135, 0.14, 0xffb339)
  block(body, 0, 1.2, -0.37, 0.22, 0.22, 0.54, dark)
  return (p) => {
    body.visible = !!p && (p.hp > 0 || !!p.death)
    if (!body.visible) return
    body.position.set(p.x, p.y, p.z)
    body.rotation.y = p.yaw
    body.rotation.x = -0.11 * Math.sin(Math.PI * (p.reloadProgress ?? 1))
    if (p.death) {
      const drop = T.MathUtils.smoothstep(p.death.time, 0, 0.7)
      body.rotation.x = drop * 1.54
      body.position.y += drop * (p.death.floor + 0.24 - p.y)
      body.rotation.y = Math.atan2(p.death.dx, p.death.dz)
    }
    legs[0].rotation.x =
      Math.min(0.42, Math.hypot(p.vx, p.vz) * 0.09) * Math.sin(performance.now() * 0.014)
    legs[1].rotation.x = -legs[0].rotation.x
    return true
  }
}
// A deliberately abstract first-person pulse projector, rendered on a separate depth layer.
function projector(scene) {
  const g = new T.Group()
  scene.add(g)
  const ink = 0x233039,
    ivory = 0xddd8c9,
    amber = 0xf67339
  const pod = (x, y, z, w, h, d, c) => block(g, x, y, z, w, h, d, c)
  const light = new T.MeshBasicMaterial({ color: 0xcaff6b })
  pod(0, 0, 0, 0.135, 0.14, 0.49, ink)
  pod(0, 0.062, -0.025, 0.11, 0.033, 0.36, ivory)
  pod(0, 0.086, -0.06, 0.04, 0.014, 0.32, ink)
  pod(0, 0.094, -0.06, 0.012, 0.003, 0.26, light)
  pod(0, -0.012, 0.16, 0.16, 0.155, 0.23, ivory)
  pod(0, 0.013, 0.28, 0.13, 0.11, 0.02, ink)
  pod(0, 0.018, 0.292, 0.071, 0.016, 0.005, light)
  for (let j = 0; j < 5; j++) pod(-0.07, 0.006, -0.06 - j * 0.032, 0.012, 0.062, 0.013, amber)
  pod(0, 0, -0.235, 0.15, 0.16, 0.047, amber)
  pod(0, 0, -0.28, 0.11, 0.12, 0.06, ink)
  pod(-0.06, -0.084, -0.126, 0.105, 0.124, 0.15, 0x36434a).rotation.z = 0.4
  const arm = pod(-0.22, -0.18, 0.025, 0.16, 0.16, 0.44, 0x425861)
  arm.rotation.set(0.36, -0.78, 0.23)
  const flash = pod(0, 0, -0.34, 0.1, 0.1, 0.07, light)
  return (now, kick, v, progress = 1) => {
    const tilt = Math.sin(Math.PI * progress)
    flash.visible = kick > 0.66
    g.position.set(
      0.265 + Math.cos(now * 0.01) * v * 0.006,
      -0.224 + Math.sin(now * 0.02) * v * 0.005 + kick * 0.012,
      -0.637 + kick * 0.036,
    )
    g.scale.setScalar(0.78)
    g.rotation.set(0.08 + kick * 0.064 + 0.19 * tilt, 0.18, -0.045 - 0.42 * tilt)
  }
}
export function makeScene(canvas, pilot, preview = null, mapId = 'spillway', onImpact) {
  // Prefer the discrete GPU on dual-graphics PCs. The browser and OS retain
  // device selection, including fallback to integrated graphics.
  const renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: 'high-performance',
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.autoClear = false
  renderer.info.autoReset = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(fov, 1, 0.04, 170)
  scene.background = new T.Color(0xb4d8ed)
  scene.fog = new T.FogExp2(0xd4e4ef, 0.017)
  const hemi = new T.HemisphereLight(0xe2efff, 0xe1cab5, 1.65)
  scene.add(hemi)
  const sun = new T.DirectionalLight(0xfff1d9, 2.3)
  sun.position.set(-14, 21, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -23,
    right: 23,
    top: 23,
    bottom: -23,
    near: 0.2,
    far: 65,
  })
  sun.shadow.normalBias = 0.015
  sun.shadow.bias = -0.00018
  scene.add(sun)
  const shadows = arenaShadows(scene, sun, renderer)
  const budget = detailBudget()
  let limit = 92
  const pixelLimit = () => limit
  const detail = (mesh) => actorDetail(mesh, camera, pixelLimit)
  if (preview) prepareDetail(preview.assets)
  const terrain = new T.Group()
  scene.add(terrain)
  // Fixed finite palette of deterministic surfaces shared by all arenas in
  // this renderer. Map-specific signs, skies and light volumes remain local.
  const finishes = new Map()
  function keep(type, paint) {
    if (!finishes.has(type)) {
      const map = paint()
      map.userData.sharedSurface = true
      finishes.set(type, map)
    }
    return finishes.get(type)
  }
  const mask = wallMask(renderer)
  let clearMap, releasePrevious, shutters, covered
  function setMap(id) {
    if (id === mapId && clearMap) return
    releasePrevious?.()
    releasePrevious = clearMap?.(true)
    mapId = id
    covered = barrier(maps[id])
    shutters?.dispose()
    shutters = maps[id].boards ? vaultFX(scene, maps[id].boards, id, keep) : null
    clearMap = buildLandscape(terrain, maps[id], pilot, sun, hemi, keep)
    shadows(terrain)
    renderer.shadowMap.needsUpdate = true
  }
  setMap(mapId)
  const fronts = new Map([
    ['Deagle', muzzle.z],
    ['Tempest', tempestMuzzle.z],
  ])
  for (const name of preview?.looks ? [...preview.looks, 'Cove'] : []) {
    const body = preview.assets.props.getObjectByName(name + '_Body')
    if (body) fronts.set(name, new T.Box3().setFromObject(body).min.z)
  }
  const glint = new T.Mesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      color: 0xffdd92,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  glint.visible = false
  scene.add(glint)
  function flash(other, group, glint) {
    glint.visible = false
    if (
      other?.utility ||
      !(other?.kick > 0.48) ||
      other.knife ||
      (other.lastSuppressed ?? other.appearance?.suppressed) ||
      !other.hp
    )
      return
    const name = other.sidearm ? 'Cove' : (other.appearance?.style ?? 'Delta')
    const prop = group?.getObjectByName('RivalLooks')?.getObjectByName(name)
    if (!prop || !fronts.has(name)) return
    const gold = name === 'Deagle'
    const tempest = name === 'Tempest'
    glint.material.color.set(tempest ? 0x84eaff : 0xffdd92)
    prop.localToWorld(
      glint.position.set(
        0,
        gold ? muzzle.y : tempest ? tempestMuzzle.y : 0.04,
        fronts.get(name) - 0.16,
      ),
    )
    prop.getWorldQuaternion(glint.quaternion)
    glint.scale
      .set(0.065, 0.058, 0.13)
      .multiplyScalar(other.kick * (gold ? 1.42 : other.sidearm ? 0.69 : 1))
    glint.material.opacity = other.kick
    glint.visible = true
  }
  const drawUtility = utilityFX(scene, preview?.assets.props, camera)
  const markArmor = armorMarker(scene)
  let markFlag, drawInfection
  const bot = preview ? preview.assets.flint : new T.Group()
  const maskTarget = practiceScreen(renderer)
  const opponent = preview
    ? preview.actor(scene, preview.assets, undefined, detail)
    : avatar(scene, bot)
  function member(group, seat) {
    const draw = preview
      ? preview.actor(group, preview.assets, seat, detail)
      : avatar(group, new T.Group(), seat)
    const pulse = new T.Mesh(glint.geometry, glint.material.clone())
    group.add(pulse)
    return (pose, now, boards, visibility) => {
      const changed = draw(kicked(pose), now)
      flash(pose, group, pulse)
      mask.apply(group, pose, covered(camera.position, pose, boards), null, visibility)
      return changed
    }
  }
  function kicked(pose) {
    return pose?.kick ? { ...pose, pitch: pose.pitch + pose.kick * 0.085 } : pose
  }
  let outline,
    drawSquad,
    inTeams = false
  const foreground = new T.Scene(),
    handcam = new T.PerspectiveCamera(preview ? 57 : 65, 1, 0.01, preview ? 35 : 4)
  const view = preview?.firstPerson(
    foreground,
    renderer,
    preview.assets,
    preview.name,
    preview.suppressed,
  )
  const hand = view ? view.draw : projector(foreground)
  if (!view) {
    foreground.add(new T.HemisphereLight(0xffffff, 0xb9ccd3, 2), sun.clone())
    foreground.children.at(-1).castShadow = false
  }
  const drawImpacts = impactFX(scene, onImpact)
  // Bound the color, depth and multisample buffers on high-DPI and 4K
  // displays. Keep the crosshair and HTML HUD at their native resolution.
  let pixelBudget = 2560 * 1440
  function resize() {
    if (!innerWidth || !innerHeight) return
    const ratio = Math.min(
      1.5,
      devicePixelRatio,
      Math.sqrt(pixelBudget / (innerWidth * innerHeight)),
    )
    renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio)
    for (const c of [camera, handcam]) {
      c.aspect = innerWidth / innerHeight
      c.updateProjectionMatrix()
    }
  }
  resize()
  canvas.addEventListener('webglcontextrestored', () => {
    pixelBudget = 1920 * 1080
    resize()
    renderer.shadowMap.needsUpdate = true
  })
  addEventListener('resize', resize)
  let stage, self
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let last,
    crowned = false
  return {
    view,
    setMap,
    drawFinale:
      preview &&
      ((cast, pose) => {
        stage ??= finaleStage(renderer, preview.assets)
        stage(cast, pose)
      }),
    surface: (player) => drawImpacts.surface(player, mapId),
    stats: () => ({ ...renderer.info.render, textures: renderer.info.memory.textures }),
    pose: () => ({ ...last, map: mapId, fov: camera.fov, aspect: camera.aspect }),
    render(p, other, now, kick, point, home = false, match = null, elapsed = 0) {
      renderer.info.reset()
      limit = budget(elapsed)
      if (!match?.rangeScene) clearMap.update(now, p, other)
      last = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch }
      camera.position.set(p.x, p.y, p.z)
      camera.rotation.set(p.pitch, p.yaw, p.roll ?? 0, 'YXZ')
      const dancing = !home && preview && p.hp > 0 && isEmote(p.emote)
      let thirdPerson = false
      if (dancing) {
        const dancer = { ...p, y: p.y - eye, map: mapId }
        other = visibleToDancer(dancer, other, match?.boards, camera.aspect, match?.effects)
        thirdPerson = followDancer(camera, dancer, match?.boards, reduced.matches)
        if (thirdPerson) {
          self ??= preview.actor(scene, preview.assets, p.seat)
          self(dancer, now)
          renderer.shadowMap.needsUpdate = true
        }
      }
      if (!thirdPerson && self?.(null, now)) renderer.shadowMap.needsUpdate = true
      const zoom = p.zoom ?? 1
      const lens = home ? (p.fov ?? 54) : verticalField(zoom)
      if (!thirdPerson && camera.fov !== lens) {
        camera.fov = lens
        camera.updateProjectionMatrix()
      }
      if (!!match?.challenge !== crowned && preview?.assets?.flint) {
        crowned = !!match?.challenge
        champion(preview.assets.flint, crowned)
        renderer.shadowMap.needsUpdate = true
      }
      let planes
      const teams = Array.isArray(other)
      if (teams !== inTeams) {
        if (teams) {
          opponent(null, now)
          glint.visible = false
          drawSquad ??= squad(scene, member)
        } else drawSquad(null, p, camera, now, [])
        renderer.shadowMap.needsUpdate = true
        inTeams = teams
      }
      if (teams) {
        if (
          drawSquad(
            other,
            p,
            camera,
            now,
            match?.effects ?? [],
            match?.mode === 'infected',
            match?.boards,
            !!match?.gun,
          )
        )
          renderer.shadowMap.needsUpdate = true
      } else {
        if (opponent(kicked(other), now)) renderer.shadowMap.needsUpdate = true
        const rig = rigIndex(other?.appearance?.wardrobe, other?.seat)
          ? preview?.assets.flint
          : preview?.assets.rival
        flash(other, rig, glint)
        if (!home && !match?.rangeScene)
          planes = mask.apply(
            rig ?? bot,
            other,
            covered(camera.position, other, match?.boards),
            glint,
          )
      }
      if (match?.mode === 'infected') drawInfection ??= infectedFX(scene)
      drawInfection?.(match, now)
      shutters?.update(match?.boards, now)
      const flagMode = !home && mapId === 'flare' && match?.mode === 'flag' && !match.practice
      markArmor(flagMode ? null : match?.armorSpot, now)
      if (flagMode && match.flag) markFlag ??= flagMarker(scene)
      markFlag?.(flagMode ? match : null, p, other, now)
      const veil = drawUtility(
        match?.effects ?? [],
        p,
        p.seat ?? 0,
        elapsed,
        view?.releasing?.(now),
        match?.boards,
      )
      drawImpacts(match, elapsed, p.seat ?? 0)
      renderer.clear()
      const restoreTarget =
        !home && !thirdPerson && match?.practice && !teams && other
          ? maskTarget(
              preview ? (other.seat ? preview.assets.flint : preview.assets.rival) : bot,
              p,
              other,
            )
          : undefined
      // Keep the walking haze beyond the build during an aerial tour.
      // Restore the map lighting before drawing a weapon or another view.
      const fog = home && p.aerial ? scene.fog : null
      const near = fog?.near,
        far = fog?.far
      try {
        if (fog) {
          fog.near = p.aerial * 0.66
          fog.far = p.aerial * 2.3 + 21
        }
        renderer.render(match?.rangeScene ?? scene, camera)
        if (!home && match?.challenge && p.seat === 0 && other?.seat === 1 && other.hp > 0) {
          outline ??= botVision()
          outline(renderer, scene, camera, bot, planes)
        }
      } finally {
        if (fog) {
          fog.near = near
          fog.far = far
        }
        restoreTarget?.()
        mask.restore()
      }
      releasePrevious?.()
      releasePrevious = undefined
      if (!home && !dancing && zoom < magnification && !(p.lower >= 1)) {
        const lower = p.lower ?? 0
        handcam.rotation.set(lower * 0.83, 0, (p.handSide ?? 0) * lower * 0.56)
        handcam.position.y = ((p.scopeZoom ?? zoom) - 1) * 2.6
        view?.light?.(mapId, camera, sun, hemi, now)
        hand(
          now,
          kick,
          Math.min(1, Math.hypot(p.vx || 0, p.vz || 0) / 5),
          p.reloadProgress,
          p.reloadTail,
          p.gait,
          p.cycleProgress,
          p,
        )
        renderer.clearDepth()
        if (view) renderer.shadowMap.needsUpdate = true
        renderer.render(foreground, handcam)
      }
      return veil
    },
  }
}
