import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

// Keep the hosted renderer's import map and third-party modules intact.
// The optional texture worker resolves relative to the same public path.
export async function bundleClient() {
  const output = await build({
    absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
    entryPoints: ['public/client.js'],
    bundle: true,
    minify: true,
    target: 'es2022',
    format: 'esm',
    plugins: [
      {
        name: 'game-libraries',
        setup(b) {
          b.onResolve(
            {
              filter:
                /^\.\/(three|RoomEnvironment|GLTFLoader|utils\/(SkeletonUtils|BufferGeometryUtils))\.js$/,
            },
            ({ path }) => ({ path, external: true }),
          )
        },
      },
    ],
    write: false,
  })
  return Buffer.from(output.outputFiles[0].contents)
}
