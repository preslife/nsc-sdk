# NSC16 preview measurements

This local validation set includes 15 game samples, four interactive demos, six asset collections and eight Aurora worlds. One familiar Aurora scene with a texture sidecar was measured separately because it was used during development. The results describe asset files, not the sizes of complete installed games.

## Stored bytes

Decimal MB rounded for display. Smaller values are better.

| Workload | Files | Input | NSC16 Fast | NSC16 Small | Zstd 3 | Zstd 19 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Game samples | 461 | 644.01 | 481.52 | 478.30 | 486.98 | 464.57 |
| Demos | 61 | 55.89 | 46.18 | 45.62 | 46.35 | 42.62 |
| Asset collections | 14 | 165.66 | 81.27 | 80.77 | 81.31 | 70.60 |
| Aurora worlds | 8 | 628.40 | 232.23 | 228.63 | 338.07 | 230.59 |
| **Mixed total** | **544** | **1,493.96** | **841.19** | **833.32** | **952.71** | **808.37** |
| Separate development reference | 2 | 249.61 | 23.90 | 23.62 | 88.08 | 67.77 |

NSC16 Small used 12.5% fewer bytes than Zstd 3 and 3.1% more than Zstd 19 on the mixed set. It produced smaller packs on 27 of 33 projects against Zstd 3 and 6 of 33 against Zstd 19. For the 15 game samples alone, those counts were 12 and 1.

The two reference files materially change the overall comparison. Their result is useful for workloads with similar texture data. Keep them separate when estimating savings for another project.

## Verified reads from memory

On a single Mac with Node 22.17.1, NSC16 Fast achieved 357.5 MB/s, NSC16 Small 263.9 MB/s and native Zstd 3 623.0 MB/s across the mixed sample. These are complete verified reads using the tested implementations. They include copying and hashing. Disk I/O, network, rendering and time to first interaction are outside this test.

Each project used preloaded compressed bytes, one warm-up and three timed passes with rotating order. Files were read in sequence with SDK workers and the decoded cache disabled. Throughput is total input MB divided by the sum of each project’s median elapsed seconds. The JavaScript and WebAssembly reader verified each stored and decoded section plus each complete file. The native Zstd comparison verified the compressed frame and its restored file.

## Method and limitations

- The runtime sample used fixed patterns, size limits and deterministic selection stratified by file extension and size. SHA-256 removed duplicates. 138 GLB assets account for about 475 MB. Prior exposure of these local assets to earlier codec work is unknown.
- Each NSC16 pack counts the exact index and all distinct stored objects for one project. Both profiles can use DEFLATE, raw storage and specialist transforms. The Zstd 1.5.7 baseline uses a bare frame per file, without a dictionary or an index. Both sides exclude reader software and filesystem overhead.
- Both SDK profiles and both Zstd levels reproduced every original file, checked by SHA-256 and independent byte comparison. The original Fast packs were also verified with Chrome 159 on macOS. These results were collected on the private NSC16 reference build before distribution packaging. A packaging change can affect timings.
- The game builds and datasets are private. Use the comparison command on your own data to evaluate the trade-off. Zstd 19 compression can take several minutes.

```sh
npx --no-install nsc16 compare ./level-pack --level 3
npx --no-install nsc16 compare ./level-pack --level 19
```

The command compares sizes and validates restoration. A positive `savedBytesVsZstd` means the pack is smaller. Measure actual load times separately on your target devices.
