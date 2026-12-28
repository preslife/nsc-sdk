// Build from the *released* ZIP only. Do not include any local SDK checkout.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, copyFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const [zip, destination] = process.argv.slice(2)
if (!zip || !destination) throw Error('Use node web/build.mjs RELEASE.zip NEW_DIRECTORY')
const out = resolve(destination)
const digest = createHash('sha256').update(await readFile(zip)).digest('hex')
assert.equal(digest, 'b69c3a46e5223ff24745c8c4b715ca1bb3026019e942405fd965c22506ed56c5',
  'Expected the official, unchanged NSC16 Preview 1 ZIP')
const runtime = [
  'src/reader.mjs', 'src/decode-worker.mjs', 'vendor/packet.mjs', 'vendor/mips.mjs',
  'vendor/filter.mjs', 'vendor/decoder/nsc.mjs', 'vendor/decoder/nsc.wasm',
  'encoder/codec.mjs', 'encoder/index.mjs', 'encoder/unified.mjs', 'encoder/unified.wasm',
  'LICENSE.md', 'NOTICE.md'
]

// Same synthetic 16-bit height field as the offline developer preview.
function heightField() {
  const bytes=Buffer.alloc(512*512*2);
  for (let i=0; i<512; i++) for (let j=0; j<512; j++) {
    const x=(j-256)/240, y=(i-256)/240;
    const hill=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
    const u=x+0.07*Math.sin(6*y)+0.04*Math.cos(8*x-4*y);
    const ridges=0.48*Math.abs(Math.sin(9*u+4*y))+0.29*Math.abs(Math.sin(19*x-7*y))+
      0.12*Math.sin(46*u-10*y)+0.055*Math.cos(73*x+67*y);
    const elevation=(1.1*hill(-0.18,-0.12,0.36,0.46)+0.62*hill(0.44,0.12,0.26,0.44)+
      0.45*hill(-0.68,0.15,0.23,0.51)+0.34*hill(0.13,-0.64,0.45,0.25))*(1.12-ridges*0.44);
    const meters=Math.round(Math.max(0,elevation*1580-40));
    bytes.writeUInt16LE(meters,2*(i*512+j));
  }
  return bytes;
}

await mkdir(out)
const temp = await mkdtemp(join(tmpdir(), 'nsc16-preview-'))
try {
  execFileSync('unzip', ['-q', resolve(zip), '-d', temp])
  const kit = join(temp, 'NSC16-Developer-Preview-1', 'nsc16-sdk')
  for (const name of runtime) {
    const target = join(out, 'sdk', name)
    await mkdir(dirname(target), { recursive: true })
    await copyFile(join(kit, name), target)
  }
  const { packDirectory, verifyDirectory } = await import(pathToFileURL(join(kit, 'src/node.mjs')))
  const input = join(temp, 'source')
  const pack = join(out, 'ridge')
  await mkdir(input)
  await writeFile(join(input, 'ridge.u16'), heightField())
  const stats = await packDirectory(input, pack, { blockSize: 32768 })
  assert.deepEqual(await verifyDirectory(pack, input, { sha256: stats.sha256 }), { files: 1, bytes: 524288 })
  const { files: [ridge] } = JSON.parse(await readFile(join(pack, 'assets.json')))
  assert.equal(ridge.blocks.length, 16)
  assert.equal(stats.objects, 16)
  assert.ok(ridge.blocks.every(b => b.size === 32768 && b.mode === 'plain' &&
    ['ns','deflate','raw'].includes(b.method)))
  for (const file of ['app.mjs', 'demo.css', 'landscape.mjs', 'file-worker.mjs', 'mark.svg', 'preview.png']) {
    await copyFile(join(here, file), join(out, file))
  }
  const html = await readFile(join(here, 'index.html'), 'utf8')
  assert.ok(html.includes('__PIN__'))
  await writeFile(join(out, 'index.html'), html.replace('__PIN__', stats.sha256))
  console.log('Verified synthetic demo pack', stats)
} finally {
  await rm(temp, { recursive: true, force: true })
}
