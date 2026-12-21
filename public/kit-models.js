import { supportModel } from './support-models.js'
import { spasModel } from './spas-model.js'
import { addBlades } from './blade-models.js'
import { addUtilities } from './utility-view.js'

// The offline shading pass and the live renderer need exactly the same geometry.
export async function kitModels(load) {
  const [props, hands, rival, flint, guestHands, ...standalone] = await Promise.all(
    ['props', 'hands', 'rival', 'flint', 'flint-hands', 'cove', 'surge', 'swift'].map(load),
  )
  // The standalone GLBs store vertex colors and UVs. Reuse the original
  // atlas and shaders so both views can share the exact same materials.
  const finishes = new Map()
  props.traverse((o) => {
    if (o.isMesh) finishes.set(o.material.name, o.material)
  })
  for (const model of standalone) {
    model.traverse((o) => {
      if (o.isMesh) o.material = finishes.get(o.material.name)
    })
    props.add(...model.children)
  }
  for (const model of [props, hands, rival, flint, guestHands])
    model.traverse((o) => {
      if (!o.isMesh) return
      if (o.material.map) o.material.map.anisotropy = 4
      if (o.material.transparent) o.material.depthWrite = false
    })
  const knife = props.getObjectByName('Knife')
  const karambit = props.getObjectByName('Karambit')
  karambit.visible = false
  knife.visible = false
  for (const rig of [hands, guestHands]) rig.getObjectByName('Free').visible = false
  addUtilities(props)
  addBlades(props)
  props.add(spasModel(), supportModel('Lever'), supportModel('Belt'))
  return { props, hands, rival, flint, guestHands }
}
