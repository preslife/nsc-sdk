# NSC16 Asset SDK

**Developer preview · 0.1.0-preview.1 · Node.js 22.17+ and modern browsers**

Pack a directory of game assets once, then fetch only the parts a scene needs. NSC16 restores the original bytes and checks their SHA-256 digests. Use the standalone command line, a Node build step or a browser loader. No npm runtime dependencies or hosted service are required.

[Preview downloads](https://github.com/preslife/nsc-sdk/releases) · [Getting started](docs/getting-started.md) · [Benchmark results](docs/benchmarks.md) · [Evaluation licence](LICENSE.md)

![NSC16 demo displaying a verified synthetic terrain of 512 by 512 elevation samples](docs/terrain.png)

## Try a range read

Read the [evaluation licence](LICENSE.md) before installing or using the SDK. If you agree, choose the **NSC16 developer preview ZIP** under Releases and check its SHA-256 against the release notes. Extract the ZIP, open a terminal in the extracted folder and run this command.

```sh
node nsc16-sdk/bin/nsc16.mjs demo
```

Open the printed localhost address in Chrome. Switch between **One strip** and **Full terrain**. The demo generates a 512 × 512 height field, then reads one of 16 sections or the complete file. Press Ctrl+C to stop the server.

The repository contains documentation and an integration example. The SDK binaries and command line are separate release assets. GitHub’s automatic source archives contain only the repository files.

## Test your own assets

The [quick start](docs/getting-started.md) covers offline installation and includes a working [Node example](examples/check-pack.mjs). For a first test, use a clean directory of files you have permission to process. Keep the originals. All regular files under the input directory are included, even hidden ones.

```sh
node nsc16-sdk/bin/nsc16.mjs pack ./game-assets ./test-pack --strategy small
node nsc16-sdk/bin/nsc16.mjs verify ./test-pack ./game-assets
node nsc16-sdk/bin/nsc16.mjs compare ./test-pack --level 3
node nsc16-sdk/bin/nsc16.mjs compare ./test-pack --level 19
```

Add `--aurora` when packing compatible Aurora scenes and texture sidecars. NSC16 uses its own format. Zstandard is available as an optional size comparison in Node.

## Where it helps

The Small profile produced smaller packs than Zstd 3 on 27 of 33 local project samples. Zstd 19 won on 27 of 33. The native Zstd 3 reader was faster in our in-memory test. Results vary by asset type, so measure the assets your own game actually loads. [See the full method and results.](docs/benchmarks.md)

## Terms and scope

This is proprietary software for internal technical evaluation. You may try it in a private prototype. Shipping a game, public web deployment, redistribution, hosting for others and production use require separate written permission. See the [full licence](LICENSE.md) and [third-party notices](NOTICE.md).

Validated with Node 22.17.1 and Chrome 159 on macOS. Other operating systems, browsers and physical mobile devices remain unverified. Retain originals and pin both the reader version and a trusted manifest digest. Use trusted inputs and private test infrastructure. This preview has no compatibility guarantee or independent security certification.
