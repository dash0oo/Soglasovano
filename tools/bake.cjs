// Requires Playwright, g++, Embree 3 and libpng. Start Vite first, then run node tools/bake.cjs.
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const { writeFileSync, mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

async function bake() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-'))
  const geometry = join(dir, 'geometry.dat')
  const app = join(dir, 'light')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.route('**/bake', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
    await page.route('**/geometry', route => {
      writeFileSync(geometry, route.request().postDataBuffer())
      return route.fulfill({ body: 'OK' })
    })
    await page.goto(`${process.env.ORIGIN || 'http://localhost:5173'}/bake`)
    console.log(await page.evaluate(async () => (await import('/tools/geometry.ts')).exportGeometry()))
    await browser.close()
    execFileSync('g++', ['-std=c++17', '-O3', '-march=native', '-fopenmp', 'tools/light.cpp', '-lembree3', '-lpng', '-o', app])
    execFileSync(app, [geometry, process.argv[2] || '64', 'public/maps/visibility.png'], { stdio: 'inherit' })
  } finally {
    await browser.close()
    rmSync(dir, { recursive: true, force: true })
  }
}
bake().catch(err => { console.error(err); process.exitCode = 1 })