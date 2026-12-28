// Run inside a private project with nsc16-sdk installed.
import { openDirectory } from "nsc16-sdk/node"

const [path, sha256] = process.argv.slice(2)
if (!path || !/^[a-f0-9]{64}$/.test(sha256 ?? "")) {
  throw Error("Expected a pack directory and its lowercase SHA-256 digest.")
}

const pack = await openDirectory(path, { sha256 })
try {
  for (const file of pack.files) {
    const first = await pack.read(file.path, { end: Math.min(file.size, 16) })
    console.log(file.path, file.size, Buffer.from(first).toString("hex"))
  }
} finally {
  pack.close()
}
