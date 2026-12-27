import fs from 'node:fs'
import path from 'node:path'

const appDir = path.resolve('src/app')
const routes = []

function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)

    if (entry.isDirectory()) {
      scan(fullPath)
      continue
    }

    if (entry.name !== 'page.tsx') continue

    const relative = path.relative(appDir, fullPath)
    const segments = relative.split(path.sep).slice(0, -1)

    const routeSegments = segments
      .filter((segment) => !/^\(.*\)$/.test(segment))
      .map((segment) => {
        const dynamic = segment.match(/^\[(?:\.\.\.)?(.+)\]$/)
        return dynamic ? `:${dynamic[1]}` : segment
      })

    const route = '/' + routeSegments.join('/')

    routes.push({
      route,
      type: route.includes(':') ? 'dynamic' : 'static',
      source: path.relative(process.cwd(), fullPath).replaceAll(path.sep, '/'),
    })
  }
}

scan(appDir)
routes.sort((a, b) => a.route.localeCompare(b.route))

console.log(`Total pages: ${routes.length}`)
console.log(`Static routes: ${routes.filter(r => r.type === 'static').length}`)
console.log(`Dynamic routes: ${routes.filter(r => r.type === 'dynamic').length}`)
console.table(routes)

const collisions = routes.filter(
  (route, index) => routes.findIndex(r => r.route === route.route) !== index,
)

if (collisions.length) {
  console.error('Duplicate route patterns detected:', collisions)
  process.exitCode = 1
}
