const { chromium } = require('playwright')
const { writeFileSync } = require('node:fs')

async function render() {
  const [file, width, height, eye, target, gate] = process.argv.slice(2)
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
    await page.route('**/snap', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }))
    await page.goto(`${process.env.ORIGIN || 'http://localhost:5173'}/snap`)
    const image = await page.evaluate(async parameters => {
      const { renderFrame } = await import('/tools/preview.ts')
      return renderFrame(...parameters)
    }, [eye, target, gate].map(Number))
    writeFileSync(file, Buffer.from(image.split(',')[1], 'base64'))
    console.log(`Rendered ${file} at ${width}x${height}`)
  } finally {
    await browser.close()
  }
}
render().catch(error => { console.error(error); process.exitCode = 1 })