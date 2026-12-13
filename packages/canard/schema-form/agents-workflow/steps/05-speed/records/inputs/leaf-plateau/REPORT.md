# Leaf-write instruction plateau

The standing gate measures a warm-up interaction in one V8 isolate. The first arm to prepare a form was high in every matrix run. The second could be high or low with identical bundle bytes.
Node v24.20.0 used `--max-opt=1 --always-sparkplug --no-concurrent-sparkplug`. H and L are the ~1.40M and ~1.25M retired-instruction clusters. Counts are H/L per position.
Both matrices use the copied gate, driver and load probe. The source CWD matrix preserves the normal first-copy build CWD and reproduces both historical br9/br8 bundle hashes. The scratch CWD matrix varies generated region comments. The original shell rejects self-pairs and g0 lacks it.

| First → other | Runs per matrix | Source CWD first | Source CWD other | Scratch CWD first | Scratch CWD other |
| --- | ---: | ---: | ---: | ---: | ---: |
| g0 → g0 | 10 | 10/0 | 1/9 | 10/0 | 0/10 |
| sp3 → sp3 | 10 | 10/0 | 9/1 | 10/0 | 9/1 |
| br8 → br8 | 10 | 10/0 | 9/1 | 10/0 | 5/5 |
| br9 → br9 | 10 | 10/0 | 0/10 | 10/0 | 2/8 |
| br9 → br8 | 5 | 5/0 | 1/4 | 5/0 | 0/5 |
| br8 → br9 | 5 | 5/0 | 1/4 | 5/0 | 3/2 |
| br8 → br7 | 5 | 5/0 | 5/0 | 5/0 | 5/0 |
| br9 → g0 | 5 | 5/0 | 5/0 | 5/0 | 5/0 |

Raw runs are `out/leafp-cwd-*-instr/run-*.json` and `out/leafp-*-instr/run-*.json`. Builds and all cache writes stayed in scratch. Both bundle checks ran before each series.

The gate warms a shared isolate in arm order (`harness/instr.mts:14–25`). Reversing only warm-up on the historical br9/br8 bytes gave low br9 and high br8 in 4/5 runs. Reversing bundle load kept br9 high and br8 low 5/5.
Removing explicit warm-up put the second arm first in the discarded round. That arm was high and the first arm was low 3/3. Preparing without running warm-up writes still produced the original split 3/3.
`settle/propagation/commit/utils/copyTwin.ts:9` spreads the record twin. It is byte-identical in all five engines. `buildOutput.ts:51–59` builds the twin with keyed stores starting from an empty record.
`leafp-clone-full/01.log` shows the first arm encountering a 258-key dictionary twin on its 12th clone and turning slot #10 from POLYMORPHIC to MEGAMORPHIC. The second arm reaches a fast-properties twin and keeps POLYMORPHIC.
`leafp-map-prime.log` isolates the shared map effect 3/3. A spread promotes the dictionary source into a fast clone. Rebuilding through a separate keyed-store site reuses that clone’s map. Without the spread the rebuild stays dictionary.
~~~text
compiling method … <SharedFunctionInfo copyTwin> (target BASELINE)   # both bundles
CLONE 12 map 2 fast false true own keys 258 …  slot #10 CloneObject MEGAMORPHIC
CLONE 36 map 3 fast true  true own keys 258 …  slot #10 CloneObject POLYMORPHIC
~~~
`leafp-debug/01–03.log` ties high to MEGAMORPHIC and low to POLYMORPHIC through measurement. Both are Sparkplug. The standing opt/deopt trace records zero optimizing events. g0 and sp3 showed the same slot/count association.
On byte-identical br8, the probes counted 12 copyTwin calls/op in both arms. Inclusive cost was 185,365 vs 33,437 instructions/op (`leafp-br8-break-reverse/01.json`), accounting for ~152K of the split.
`br8-br9.diff` has no change to the clone or twin construction. The same br9 bytes ran at either level by warm-up order. Warm-up order therefore accounts for the level change with fixed engine source. The partner-specific frequencies remain unexplained.

The scratch driver diff (original evidence: prime-root.diff) spreads a null-prototype copy of the initial value before either arm warms and retains the result through measurement. Unchanged br9 and br8 were L/L in 10/10 runs (br9 1,251,735–1,253,216, br8 1,250,311–1,252,855). Every primed matrix pairing was L/L in two additional runs. The no-spread control was H/L 3/3.
Both slots stayed POLYMORPHIC in 3/3 primed traces. Single-engine processes gave H 10/10 for each bundle (`isolate-arm.diff`). The feedback-reset diagnostic gave L/L 10/10 (`reset-experimental.diff`). A separate reset variant exited 139. Other cells below report median retired instructions/op of three runs per configuration. Raw JSON is under `out/leafp-wide-{before,prime}-instr`.

| Cell | Standing br9 / br8 | Primed br9 / br8 |
| --- | ---: | ---: |
| commit=64 | 253,844 / 253,146 | 253,599 / 253,191 |
| commit=256 | 256,414 / 255,815 | 256,486 / 255,622 |
| context-change=64 | 210,008 / 209,406 | 209,923 / 209,293 |
| object-write=256 | 10,084,313 / 10,075,462 | 9,937,190 / 9,930,342 |
| load-defaults=256 | 116,302,190 / 116,259,318 | 117,321,786 / 117,303,316 |

`ownCopy.sh` passed g0, sp3, br7, br8 and br9.
