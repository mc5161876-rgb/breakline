import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function load(id) {
  const loader = new GLTFLoader().register(() => ({
    name: 'TextureStub',
    loadTexture: () => Promise.resolve(new T.Texture()),
  }))
  const bytes = await readFile(new URL('../public/' + id + '.glb', import.meta.url))
  return (
    await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
  ).scene
}
