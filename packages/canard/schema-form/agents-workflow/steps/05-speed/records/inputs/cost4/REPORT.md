# Engine instruction and call comparison

C = gates-br9; G = gates-g0. C/G retired instructions per operation, two independent runs; ! = both ratios > 1.03; U = either arm or ratio differs by over 3%.

| Scenario | Width | Run 1 C / G / ratio | Run 2 C / G / ratio |
|---|---:|---:|---:|
| commit | 64 | 257772 / 256768 / 1.0039 | 257270 / 256623 / 1.0025 |
| commit | 256 | 260461 / 259115 / 1.0052 | 258910 / 258259 / 1.0025 |
| commit | 1024 | 2683510 / 2679222 / 1.0016 | 2682677 / 2678697 / 1.0015 |
| leaf-write | 64 | 1294214 / 1255032 / 1.0312 | 1293946 / 1256880 / 1.0295 |
| leaf-write | 256 | 1408558 / 1409728 / 0.9992 | 1410088 / 1409694 / 1.0003 |
| leaf-write | 1024 | 3781274 / 3780851 / 1.0001 | 3782896 / 3782431 / 1.0001 |
| object-write | 64 | 2590855 / 2612091 / 0.9919 | 2590333 / 2592622 / 0.9991 |
| object-write | 256 | 10093390 / 10193899 / 0.9901 | 10091570 / 10195980 / 0.9898 |
| object-write | 1024 | 44283485 / 44723382 / 0.9902 | 44323218 / 44762864 / 0.9902 |
| context-change | 64 | 213848 / 209261 / 1.0219 | 212157 / 209174 / 1.0143 |
| context-change | 256 | 213252 / 209527 / 1.0178 | 212875 / 210216 / 1.0127 |
| context-change | 1024 | 215430 / 210889 / 1.0215 | 214803 / 212321 / 1.0117 |
| subtree-reset | 64 | 2168334 / 2144554 / 1.0111 | 2167977 / 2171064 / 0.9986 |
| subtree-resetU | 256 | 2287613 / 2147525 / 1.0652 | 2285446 / 2290029 / 0.9980 |
| subtree-reset | 1024 | 4655839 / 4658924 / 0.9993 | 4664165 / 4662033 / 1.0005 |
| load-defaults | 64 | 32248381 / 32067092 / 1.0057 | 32182613 / 31952024 / 1.0072 |
| load-defaults | 256 | 117353377 / 114214217 / 1.0275 | 117429359 / 114236560 / 1.0279 |
| load-defaults! | 1024 | 456991170 / 442165773 / 1.0335 | 456859236 / 442109093 / 1.0334 |

The complete per-function C/G call counts, width trends, and source locations are in [call-differences.md](call-differences.md); raw records are in `ccounts/` and `gcounts/`.
Marked cells: load-defaults=1024 (1.0335, 1.0334).

Per-field visitor comparison: only `load-defaults` has width-growing increased calls; it visits all fields. No increased width-growing visitor was observed for fields outside the fixed reached scope.
At widths 64/256/1024, eight new visitors each have G 0/0/0 and C 65/257/1025: `collectResetScope` callback, `bindValueRules`, `drainReachedEquations`, `readBindingFeature`, `readContributionOptions`, `readDirectFeature`, `readGatedBranch`, `readPresentation`.
`readInactiveEntries` (createPropagationEngine.ts:86) adds G 0/0/0, C 65/257/1025; the separate `read` callback is unchanged. See [call-differences.md](call-differences.md) and `visitors.log`.

| C operation (4 governed fields) | Width | Retired instructions/op | Counted calls/op |
|---|---:|---:|---:|
| gate | 64 | 2693772 | 1519 |
| gate | 256 | 5225362 | 1903 |
| gate | 1024 | 16808970 | 3439 |
| oneOf | 64 | 1724590 | 1284 |
| oneOf | 256 | 3160287 | 1284 |
| oneOf | 1024 | 9259194 | 1284 |

Gate = off then on, two writes per operation; oneOf = one branch switch. Both instruction costs grow with whole-form width; oneOf counted engine calls remain constant.
For gate, `placeChild` (settle/propagation/utils/readings/placeChild.ts:15) grows 70/262/1030 and `setOwnKey` (settle/propagation/utils/values/setOwnKey.ts:9) 73/265/1033. No counted oneOf function grows with width.
At fixed widths, increasing governed fields from 4 to 16 raises gate counts by 2000 and oneOf counts by 2730; two points do not establish linearity in governed fields.
Precise coverage counts engine/publisher functions and formula callbacks, not native built-ins or all surface code; equal counted calls do not imply equal instruction cost.
Instruction runs use the `instr.sh` algorithm and flags in instr.mts (original evidence: instr.mts), with CPU-time sampling removed; both bundles passed the copy and functional checks. Gate samples and per-function counts are `gates-*.json`; the reproducible driver is gates.mts (original evidence: gates.mts).
The visitor script exits 1 for the eight new width-growing load visitors, as designed. The G copy lacks that wrapper; its matching count driver generated the predecessor records directly.
No elapsed-time measurements, CPU profiles, installs, network access, or changes to either copy were used.
