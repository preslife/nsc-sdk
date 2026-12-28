import { landscape } from './landscape.mjs'

const el = id => document.getElementById(id)
const draw = landscape(el('landscape'), el('resetView'))
const version = 'NSC16 0.1.0-preview.1'
const bytes = n => n < 1024 ? n + ' B' : n < 1048576
  ? +(n / 1024).toFixed(1) + ' KiB' : +(n / 1048576).toFixed(2) + ' MiB'
const time = n => n < .1 ? '<0.1 ms' : n.toFixed(1) + ' ms'
const ratio = n => n < .1 ? '<0.1%' : n >= 99.95 && n < 100 ? 'Over 99.9%' : +n.toFixed(1) + '%'
const fileMode = () => location.hash === '#file'
let terrainSummary = '', fileSummary = ''

// Count the actual bytes delivered to the reader, including the pinned index.
// The only objects this source will request are from this build's terrain pack.
async function ridge(start, count, signal) {
  const { openPack } = await import('./sdk/src/reader.mjs')
  signal.throwIfAborted()
  let read = 0, full = 0, sections = 0
  async function source(name, { signal, maxBytes }) {
    if (!/^(assets\.json|sections\/[a-f0-9]{64}\.n16)$/.test(name)) throw Error()
    const url = new URL('./ridge/' + name, import.meta.url)
    const response = await fetch(url, { signal, redirect:'error', credentials:'omit' })
    if (!response.ok) throw Error()
    const data = new Uint8Array(await response.arrayBuffer())
    if (data.byteLength > Math.min(maxBytes, 524288)) throw Error()
    read += data.length
    if (name === 'assets.json') {
      const blocks = JSON.parse(new TextDecoder().decode(data)).files[0].blocks
      full = data.length + blocks.reduce((total, block) => total + block.length, 0)
    } else sections++
    return data
  }
  const reader = await openPack(source, {
    signal, sha256:document.body.dataset.pin, workers:0, cacheBytes:0, timeoutMs:15000
  })
  try {
    const data = await reader.read('ridge.u16', {
      start:start*32768, end:(start+count)*32768, signal
    })
    signal.throwIfAborted()
    if (sections !== count || data.length !== count*32768 || (count === 16 && read !== full)) throw Error()
    return { data, read, full, sections }
  } finally {
    reader.close()
  }
}

const position = el('position')
const amounts = [...document.querySelectorAll('[data-count]')]
const segments = Array.from({length:16}, () => el('segments').appendChild(document.createElement('i')))
let amount = 16, terrainTask, pending
function select(count, delay = 0) {
  clearTimeout(pending)
  terrainTask?.abort()
  terrainTask = new AbortController()
  const { signal } = terrainTask
  amount = count
  const cursor = +position.value - 1
  const first = Math.max(0, Math.min(16-count, cursor-Math.floor((count-1)/2)))
  const rows = 'Rows ' + (first*32) + '–' + ((first+count)*32-1)
  for (const button of amounts) button.setAttribute('aria-pressed', +button.dataset.count === count)
  segments.forEach((segment,i) => segment.classList.toggle('lit',i>=first && i<first+count))
  el('range').textContent = rows
  position.setAttribute('aria-valuetext', 'Section ' + (cursor+1) + ', ' + rows)
  terrainSummary = ''
  el('terrainShare').disabled = true
  el('terrainCheck').hidden = true
  el('overlay').hidden = el('spinner').hidden = false
  el('retry').hidden = true
  el('terrainMessage').textContent = el('terrainStatus').textContent = 'Reading and verifying…'
  el('explain').textContent = 'Opening the terrain pack…'
  for (const id of ['sectionCount','packSize','readSize','restored']) el(id).textContent = '—'
  draw(null)
  pending = setTimeout(async () => {
    try {
      const { data, read, full, sections } = await ridge(first, count, signal)
      if (signal.aborted) return
      draw(data,first*32)
      el('sectionCount').textContent = sections + ' / 16'
      el('packSize').textContent = bytes(full)
      el('readSize').textContent = bytes(read)
      el('restored').textContent = bytes(data.length)
      el('explain').textContent = count === 16
        ? 'All 512 rows restored. Try one strip to read just the part you need.'
        : ratio(100*(1-read/full)) + ' fewer pack bytes read than the full terrain. The index is included.'
      el('terrainStatus').textContent = rows + ' verified. Read ' + bytes(read) + ', restored ' + bytes(data.length) + '.'
      terrainSummary = [version + ' · Terrain demo', 'Synthetic 512 × 512 heightmap · Fast',
        rows + ' · ' + count + '/16 sections', 'Full pack ' + full + ' bytes',
        'Read ' + read + ' bytes with index', 'Restored ' + data.length + ' bytes · SHA-256 passed'].join('\n')
      el('overlay').hidden = true
      el('terrainCheck').hidden = el('terrainShare').disabled = false
    } catch {
      if (signal.aborted) return
      el('spinner').hidden = true
      el('retry').hidden = false
      el('terrainMessage').textContent = el('terrainStatus').textContent =
        'Couldn’t read and verify this terrain. Check your connection and retry.'
      el('explain').textContent = 'Use a current browser with WebAssembly and Web Crypto enabled.'
    }
  }, delay)
}
for (const btn of amounts) btn.onclick = () => select(+btn.dataset.count)
el('retry').onclick = () => select(amount)
position.oninput = () => select(amount === 16 ? 1 : amount, 75)
// Clicking the current handle on a full selection also selects a single strip.
position.onclick = () => { if (amount === 16) select(1) }
position.onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(1) }
}
position.onpointermove = e => {
  const rect = position.getBoundingClientRect()
  const index = Math.floor(16*(e.clientX-rect.left)/rect.width)
  segments.forEach((seg,i) => seg.classList.toggle('pointed',i===index))
}
position.onpointerleave = () => segments.forEach(seg => seg.classList.remove('pointed'))

// There is no upload endpoint. The codec receives a nameless Blob and
// returns only counters after the round trip succeeds.
let fileTask, worker, deadline
function panel(name) {
  for (const id of ['choose','running','failed','result']) el(id).hidden = id !== name
}
function stopTest() {
  clearTimeout(deadline)
  fileTask?.abort()
  worker?.terminate()
  fileTask = worker = null
}
function resetFile() {
  stopTest()
  fileSummary = ''
  el('fileStatus').textContent = ''
  panel('choose')
}
function fail(message) {
  stopTest()
  fileSummary = ''
  panel('failed')
  el('fileError').textContent = message
  el('restart').focus({preventScroll:true})
}
function finish({ source, packed, frames, encodeMs, decodeMs }, sample) {
  stopTest()
  const change = (source-packed)*100/source
  const saving = change === 0 ? 'Same size' : ratio(Math.abs(change)) + (change > 0 ? ' smaller' : ' larger')
  el('saving').textContent = saving
  const delta = Math.abs(packed-source).toLocaleString('en')
  el('verdict').textContent = packed === source ? 'The verified round trip kept the same size.'
    : packed > source ? delta + ' extra bytes. Already compressed assets often grow.'
    : delta + ' bytes saved, including frame overhead.'
  el('before').textContent = el('returned').textContent = bytes(source)
  el('after').textContent = bytes(packed)
  el('frames').textContent = frames
  el('encodeMs').textContent = time(encodeMs)
  el('decodeMs').textContent = time(decodeMs)
  for (const [id,size] of [['originalBar',source],['packedBar',packed]]) {
    const bar = el(id)
    bar.max = Math.max(packed,source)
    bar.value = size
    bar.setAttribute('aria-valuetext',size + ' bytes')
  }
  fileSummary = [version + ' · Browser file test',
    (sample ? 'Sample terrain' : 'Local file') + ' · ' + frames + ' NSCF frame' + (frames === 1 ? '' : 's') + ', up to 4 MiB',
    'Input ' + source + ' bytes · Stored ' + packed + ' bytes',
    'Restored ' + source + ' bytes · SHA-256 and byte comparison passed',
    'Encode ' + time(encodeMs) + ' · Decode ' + time(decodeMs),
    'One run after warm-up, excluding file I/O'].join('\n')
  panel('result')
  el('fileStatus').textContent = saving + '. Restored and verified ' + bytes(source)
  el('again').focus({preventScroll:true})
}
async function testFile(file, sample = false) {
  resetFile()
  if (!sample && (!file?.size || file.size > 64*1024*1024)) {
    fail('Choose one non-empty file up to 64 MiB. Your file was not read.')
    return
  }
  const signal = (fileTask = new AbortController()).signal
  panel('running')
  el('cancel').focus({preventScroll:true})
  el('progress').value = 0
  el('phase').textContent = el('fileStatus').textContent = 'Preparing a local test…'
  const failure = () => {
    if (!signal.aborted) fail('Couldn’t complete the verified round trip. Keep the original file. Check your connection and try a smaller file in a current browser.')
  }
  deadline = setTimeout(failure,90000)
  try {
    let input
    if (sample) {
      const { data } = await ridge(0,16,signal)
      input = new Blob([data])
    } else input = file.slice(0)
    if (signal.aborted) return
    worker = new Worker(new URL('./file-worker.mjs', import.meta.url), { type:'module' })
    worker.onerror = worker.onmessageerror = failure
    worker.onmessage = ({ data }) => {
      if (signal.aborted) return
      if (data.failed) return failure()
      if (data.result) return finish(data.result, sample)
      el('progress').value = data.progress * 100
      el('phase').textContent = 'Verified ' + Math.round(data.progress*100) + '%'
    }
    worker.postMessage(input)
  } catch { failure() }
}
el('sample').onclick = () => testFile(null,true)
el('pick').onclick = () => el('asset').click()
el('asset').onchange = e => {
  const file = e.target.files[0]
  e.target.value = ''
  if (file) testFile(file)
}
for (const id of ['again','restart','cancel']) el(id).onclick = () => {
  resetFile()
  el('pick').focus({preventScroll:true})
}
const drop = el('dropZone')
window.addEventListener('dragover', e => {
  if (!e.dataTransfer.types.includes('Files')) return
  e.preventDefault()
  drop.classList.toggle('over',drop.contains(e.target) && !el('choose').hidden)
})
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) drop.classList.remove('over')
})
window.addEventListener('drop', e => {
  e.preventDefault()
  drop.classList.remove('over')
  if (!fileMode() || !drop.contains(e.target) || el('choose').hidden) return
  if (e.dataTransfer.files.length !== 1) return fail('Choose one file at a time.')
  testFile(e.dataTransfer.files[0])
})

const feedback = el('feedback')
for (const btn of document.querySelectorAll('[data-feedback]')) btn.onclick = () => {
  const text = fileMode() ? fileSummary : terrainSummary
  el('shareBlock').hidden = !text
  el('dialogTitle').textContent = text ? 'Share your results' : 'Give feedback'
  el('summary').value = text
  el('copyStatus').textContent = ''
  // Wait for an explicit click before including the visible summary in a URL.
  el('report').href = 'https://github.com/preslife/nsc-sdk/issues/new?template=benchmark.yml'
  feedback.showModal()
}
el('report').onclick = e => {
  const target = new URL(e.currentTarget.href)
  target.searchParams.set('results',el('summary').value)
  target.searchParams.set('title','[Results] ' + (fileMode() ? 'Browser file test' : 'Terrain demo'))
  e.currentTarget.href = target.href
}
el('close').onclick = () => feedback.close()
feedback.onclose = () => {
  el('summary').value = ''
  el('report').href = 'https://github.com/preslife/nsc-sdk/issues/new?template=benchmark.yml'
}
el('copyResult').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('summary').value)
    el('copyStatus').textContent = 'Summary copied.'
  } catch {
    el('summary').focus()
    el('summary').select()
    el('copyStatus').textContent = 'Select Copy on your device to copy the highlighted text.'
  }
}
function route() {
  const local = fileMode()
  if (feedback.open) feedback.close()
  el('terrainPanel').hidden = local
  el('filePanel').hidden = !local
  el(local ? 'fileLink' : 'terrainLink').setAttribute('aria-current','page')
  el(local ? 'terrainLink' : 'fileLink').removeAttribute('aria-current')
  el('title').textContent = local ? 'Test your own file' : 'Stream a landscape'
  el('intro').textContent = local ? 'Compress, restore and compare every byte in your browser.'
    : 'Read one strip or restore the entire heightmap. Every read is verified.'
  if (local) {
    clearTimeout(pending)
    terrainTask?.abort()
  } else {
    resetFile()
    select(amount)
  }
}
window.addEventListener('hashchange',route)
window.addEventListener('pagehide', () => { stopTest(); terrainTask?.abort(); clearTimeout(pending) })
window.addEventListener('pageshow', e => {
  if (e.persisted) { resetFile(); route() }
})
route()
