/**
 * For looking at examples/ while working on Emboss: `npm run examples`.
 * The examples import '@emboss-js/core' like an app would; here that means src/.
 */
import { fileURLToPath } from 'node:url'

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url))

export const alias = [
  { find: /^@emboss-js\/core$/, replacement: src('index.ts') },
  { find: /^@emboss-js\/core\/extensions\/free$/, replacement: src('extensions/free/index.ts') },
]

export default { resolve: { alias } }
