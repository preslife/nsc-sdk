# Getting started with NSC16

## Try the preview in your browser

[Read part of a heightmap](https://preslife.github.io/nsc-sdk/) or [test one file locally](https://preslife.github.io/nsc-sdk/#file) with WebAssembly and Web Crypto. No installation or account is needed. The file test runs in a worker using the standalone codec. It accepts one non-empty file up to 64 MiB, split into independent frames of at most 4 MiB. It includes frame overhead and checks the restored bytes against the original. Use the Node packer below to measure a complete project with its index and optional transforms.

Choose **Share results** to review and copy the numbers. Opening a GitHub draft sends only the displayed summary and a generic title to GitHub. It will ask you to sign in before you can submit a public issue. [Report demo problems](https://github.com/preslife/nsc-sdk/issues/new?template=demo.yml) without attaching private assets.

## Install from a release

Use Node.js 22.17 or later. Read the [evaluation licence](../LICENSE.md). If you agree, download `nsc16-sdk-0.1.0-preview.1.tgz` from the [release page](https://github.com/preslife/nsc-sdk/releases). Compare its SHA-256 digest with the release notes and `SHA256SUMS` before using it. On macOS use `shasum -a 256 FILE`, on Linux use `sha256sum FILE`, and in PowerShell use `Get-FileHash FILE -Algorithm SHA256`.

In your own private Node project, install the verified local file.

```sh
npm install --offline --ignore-scripts --no-audit --no-fund ./nsc16-sdk-0.1.0-preview.1.tgz
npx --no-install nsc16 demo
```

The package also works directly from the extracted developer ZIP. Replace `npx --no-install nsc16` with `node nsc16-sdk/bin/nsc16.mjs` when using the ZIP.

## Pack and verify

Use curated, stable input on a filesystem you control. Do not include credentials, personal data or assets you lack permission to use. Symbolic links and conflicting names are rejected. Use fresh output directories with existing parents, separate from the input. Only ordinary file contents and portable paths are retained. Permissions, timestamps and empty folders are outside the format.

```sh
npx --no-install nsc16 pack ./game-assets ./level-pack --strategy small
npx --no-install nsc16 list ./level-pack
npx --no-install nsc16 verify ./level-pack ./game-assets
npx --no-install nsc16 unpack ./level-pack ./restored
```

Every build checks the restored files before making the pack available. Save the returned `sha256` digest with your trusted application configuration. Supply it using `--sha256 HEX` for list, verify, unpack and compare. A digest obtained from the same untrusted location as the files cannot establish their origin.

`fast` is the default. `small` spends additional effort on size. `core` disables the optional DEFLATE path. `--block-size BYTES` sets the ordinary asset section size from 4,096 to 4,194,304 bytes, defaulting to 4 MiB. Smaller sections can reduce excess data fetched for range reads at the cost of extra requests and a larger index.

For Aurora, place the appropriate `.aurora` and `.textures` files in the input alongside other assets and pass `--aurora`. Include all dependencies yourself. Unsupported structures fall back to ordinary bytes.

## Read a file in Node

After installing the package, save [check-pack.mjs](../examples/check-pack.mjs) in your project. Pass a pack directory and the 64-character digest from your build.

```sh
node check-pack.mjs ./level-pack MANIFEST_SHA256
```

The `nsc16-sdk/node` entry point provides `packDirectory`, `packFiles`, `openDirectory`, `verifyDirectory` and `unpackDirectory`. The `nsc16-sdk/codec` entry point offers asynchronous `encode` and `decode` for individual buffers of 1 byte to 4 MiB before encoding. These independent frames can expand. Use packs for paths and ranges.

## Read selected assets in a private browser prototype

On an access-controlled test server, copy the package’s `src/reader.mjs`, `src/decode-worker.mjs`, `src/response.mjs` and `vendor/` tree under `/nsc16/`, preserving the directory structure. Keep the licence and notices with these files. Keep the CLI, packer and encoder off the web server. Serve JavaScript with a JavaScript MIME type, Wasm as `application/wasm` and stored sections as `application/octet-stream`. Use HTTPS or localhost with Web Crypto, module workers and WebAssembly enabled.

Place your pack’s `assets.json` beside its `sections` directory under `/level/`. Serve the final URLs without redirects. Roll out new sections before changing the index. Retain old sections while existing sessions are open. Use the manifest digest from your trusted build.

```js
import { openPack } from "/nsc16/src/reader.mjs"
import { assetResponse } from "/nsc16/src/response.mjs"

export async function openLevel(trustedDigest) {
  const pack = await openPack("/level/assets.json", {
    sha256: trustedDigest, workers: 2, cacheBytes: 24 * 1024 * 1024
  })
  return {
    header: () => pack.read("models/city.glb", { start: 0, end: 12 }),
    mesh: init => assetResponse(pack, "models/city.glb", init),
    close: () => pack.close()
  }
}
```

Ranges use an inclusive start and exclusive end. `assetResponse` returns a standard Response for GET, HEAD and a single HTTP byte range. It leaves global fetch untouched. Check response status and handle failures while reading the response body. Keep the reader open until the last read completes, then call `close()` to cancel outstanding work and release workers.

Use `pack.stream(path)` as an async iterator for large assets. All reads verify each stored and decoded section. Full buffered reads and complete Node streams also check the whole-file digest. Browser streams check individual sections only. Supply an AbortSignal per read when needed.

## Limits and recovery

The manifest limit is 16 MiB. A pack can contain up to 32,768 files, 64 GiB total and 16 GiB per file. The default buffered read ceiling is 256 MiB. The optional comparison command also limits original files to 256 MiB each. The cache setting covers retained decoded sections only. Buffers, worker instances and Wasm heaps consume additional memory. Start with a single worker on constrained devices.

On a digest mismatch, stop using that asset. Check that the index, section files and trusted pin refer to the same release. Restore from an independent known-good source. Keep your normal loading path available during evaluation.
