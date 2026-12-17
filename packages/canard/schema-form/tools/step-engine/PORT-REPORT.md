# Step engine port report

- Scope is `tools/step-engine/` on `8929574d1`. Its Git tree matches the study's pinned product tree. The tracked diff outside the tool tree is empty.
- Copied input set before path edits was 1,072 files and 3,140,038 bytes. The five fixed differential logs match the archive byte for byte.
- Ported loaders resolve product code and installed dependencies from this package. Legacy build comparisons stage external engines under ignored `out/` and point their product imports at this package.

## Tool verification

- Scenes passed with 2,561 scenes and 8,779 endpoints. The core route held 2,146 scenes and 7,512 endpoints with zero differences.
- Product routes held terminal 400, injectTo 11 and ref 4. All 180 explicit checks passed. The scene JSON matches the final external record byte for byte, including its 26 product differences and 53 archived mismatches.
- Boundary 5 passed with zero route misses and zero wrong refusals. BR9 narrow and wide instruction checks and per-field visitors passed. The largest instruction ratio was 1.0091 against the 1.03 bound.
- All 46 standing checks passed, including 42 standalone probes and four with frozen inputs. The standalone rerun exited 0 in 801.63 seconds. Editing the launcher during the first run caused a parse error after its 42 individual passes.
- Gate, inject, plain and array families matched the external verdict lines on seeds 1–8. Each reported zero disagreements. Budget, union and type lines matched their fixed records.
- The before-arrays bundle rebuilt and passed its functional proof. All six call-growth classes matched their before-arrays classification. Both Vite configs and the staged BR9 config listed the same seven scoped tests.
- All 18 before-arrays timing cells ran in 150.89 s. Fourteen exceeded 1.10, with a maximum of 1.351. The outside final run also exceeded the bound in 15 cells.
- The G0 timing comparison passed at commit=64 with a median ratio of 0.950 in 21.48 s.
- Authored-tree scan counted zero user paths, zero private paths, zero at-domains, and 53 long alphanumeric strings. The ignored run directory and fixed-record hashes are outside the scan counts.

## Workspace before and after

- Lint exited 0 before and after. Typecheck exited 2 before and after with identical logs and three errors.
- Two diagnostics are in `plugin-packages.test.tsx` and one is in `validation.plugin-retry.test.ts`.
- Both `test --run` commands exited 1 and discovered 2,404 files and 14,840 tests. Failures rose from 56 files and 184 tests to 69 files and 206 tests. The runs took 2,471.10 s and 2,421.76 s.
- All baseline failure names recurred. Of 22 additional names, 19 reported test timeouts and three hit the scaling time cap. Tool probes overlapped part of the post-copy run.
- The workspace test globs select product and story files, and the tool tree has no workspace manifest. Workspace test failure parity remains unmet.
- The named failure delta is in `out/workspace-test-comparison.txt`. The opt-in full routed suite remains unmeasured.
