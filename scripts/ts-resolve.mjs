// Test-only resolver: lets `node --experimental-strip-types` follow the
// extensionless and `@/`-prefixed imports that Next resolves natively.
// Register with:  node --import ./scripts/ts-resolve.mjs <file>
import { register } from 'node:module'
import { pathToFileURL } from 'node:url'
register('./ts-resolve-hooks.mjs', pathToFileURL('./scripts/'))
