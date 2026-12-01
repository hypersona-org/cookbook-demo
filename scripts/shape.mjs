// Writes the recipes package for one Hypersona, and with --bind regenerates src/recipe.ts from what that Hypersona
// serves for it. Usage: node scripts/shape.mjs --base https://app.hypersona.org --developer laurens [--bind]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { base: { type: 'string' }, developer: { type: 'string' }, bind: { type: 'boolean' } } })
const base = (values.base ?? process.env.HYPERSONA_BASE_URL ?? '').replace(/\/$/, '')
const developer = values.developer ?? process.env.SHAPE_DEVELOPER
if (!/^https:\/\//.test(base) || !/^[a-z0-9-]+$/.test(developer ?? '')) {
  console.error('Give --base https://... and --developer <name>')
  process.exit(2)
}

const VERSION = '1.1.0'
const turtle = readFileSync('shape/recipes.template.ttl', 'utf8').replaceAll('BASE/shapes/DEV/', `${base}/shapes/${developer}/`)
writeFileSync('shape/recipes.ttl', turtle)
console.log(`Wrote shape/recipes.ttl for ${base}/shapes/${developer}/recipes/${VERSION}`)

if (values.bind) {
  const address = `${base}/shapes/${developer}/recipes/${VERSION}`
  mkdirSync('shape/served', { recursive: true })
  for (const file of ['Recipe.schema.json', 'Recipe.context.jsonld']) {
    const response = await fetch(`${address}/${file}`)
    if (!response.ok) throw new Error(`${address}/${file} answered ${response.status}`)
    writeFileSync(`shape/served/${file}`, await response.text())
  }
  execFileSync('npx', ['hypersona-typegen', '--schema', 'shape/served/Recipe.schema.json',
    '--context', 'shape/served/Recipe.context.jsonld', '--slug', 'recipes', '--version', VERSION,
    '--iri', `${address}#Recipe`, '--import', '@hypersona-org/sdk', '--out', 'src/recipe.ts'], { stdio: 'inherit' })
}
