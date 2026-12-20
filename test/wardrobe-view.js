// Inspect the live WebGL scene after a real frame. A label or a successful
// network write alone can't prove which body, hands and items the client drew.
export async function observeWardrobe(page, checkBounds = false) {
  await page.evaluate(async (checkBounds) => {
    const T = await import('/three.js')
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (...args) {
      const kit = this.getObjectByName('Karambit')
      const pov = this.getObjectByName('Left') && kit
      const body = this.getObjectByName('Pelvis')?.parent
      const studio = !!document.querySelector('#locker:not([hidden])')
      if (pov || body?.visible || studio) {
        const gear = body?.getObjectByName('RivalLooks')
        const prop = (pov ? kit.parent : gear)?.children.find((o) => o.visible)
        const shown = {
          item: prop?.name,
          paint: [],
          cloth: [],
          parts: [],
          secondHand: false,
          armed: gear?.visible,
          upper: body?.getObjectByName('RightArm')?.quaternion.toArray(),
          pose: prop?.matrixWorld.toArray(),
        }
        const root = pov || studio ? this : body
        root.traverseVisible((o) => {
          if (o.name === 'Left fist' || o.name === shown.item + ' left grip')
            shown.secondHand = true
          if (!o.isMesh) return
          if (o.isSkinnedMesh && (o.name === 'Harbor' || o.name === 'Flint')) {
            shown.role = o.userData.role
            shown.sex = o.userData.sex
            shown.skin = o.userData.skin
            shown.markings = o.userData.markings
            shown.geometry = o.geometry.uuid
            shown.texture = o.material.map?.uuid
            shown.material = o.material.uuid
            if (checkBounds && studio) {
              const point = new T.Vector3()
              const camera = args[2]
              const stage = document.querySelector('#locker-model').getBoundingClientRect()
              const bounds = { top: 1, bottom: 0, left: 1, right: 0 }
              for (let i = 0; i < o.geometry.attributes.position.count; i++) {
                o.getVertexPosition(i, point).applyMatrix4(o.matrixWorld).project(camera)
                const x = ((1 + point.x) * 0.5 * innerWidth - stage.left) / stage.width
                const y = ((1 - point.y) * 0.5 * innerHeight - stage.top) / stage.height
                bounds.top = Math.min(bounds.top, y)
                bounds.bottom = Math.max(bounds.bottom, y)
                bounds.left = Math.min(bounds.left, x)
                bounds.right = Math.max(bounds.right, x)
              }
              shown.bounds = bounds
            }
          }
          if (o.material.userData.paint) shown.paint.push(o.material.userData.paint)
          if (o.material.userData.cloth) shown.cloth.push(o.material.userData.cloth)
          if (o.name.startsWith('Headgear · ') || o.name.startsWith('Carrier · '))
            shown.parts.push(o.name)
        })
        if (pov) {
          const rigs = kit.parent.parent.children.filter((o) => o.getObjectByName('Right'))
          window.hands = { ...shown, rig: rigs.findIndex((o) => o.visible) }
        } else {
          window.subject = { ...shown, rig: body?.getObjectByName('Flint') ? 'Flint' : 'Harbor' }
        }
      }
      after.apply(this, args)
    }
  }, checkBounds)
}
