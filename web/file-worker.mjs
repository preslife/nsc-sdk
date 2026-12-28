// Only a Blob crosses into this worker. Never send file data or identifiers
// back to the page. Each frame is discarded before reading the next.
import { encode, decode } from './sdk/encoder/codec.mjs'

const chunk = 4 * 1024 * 1024
self.onmessage = async ({ data }) => {
  try {
    if (!(data instanceof Blob) || !data.size || data.size > 64 * 1024 * 1024) throw Error()
    await decode(await encode(new Uint8Array(1024)))
    let packed = 0, frames = 0, encodeMs = 0, decodeMs = 0
    for (let start = 0; start < data.size; start += chunk) {
      const original = new Uint8Array(await data.slice(start, start+chunk).arrayBuffer())
      const t0 = performance.now()
      const frame = await encode(original)
      const t1 = performance.now()
      const check = await decode(frame)
      const t2 = performance.now()
      if (original.length !== check.length) throw Error()
      for (let i=0; i<original.length; i++) if (original[i] !== check[i]) throw Error()
      packed += frame.length
      encodeMs += t1 - t0
      decodeMs += t2 - t1
      frames++
      postMessage({ progress: (start + original.length) / data.size })
    }
    postMessage({ result: { source:data.size, packed, frames, encodeMs, decodeMs } })
  } catch {
    postMessage({ failed: true })
  }
}
