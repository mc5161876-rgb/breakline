import { buildHosted, hostedDirectory } from './online-game.js'
import { bundleClient } from './bundle-client.js'

await buildHosted(hostedDirectory, await bundleClient())
