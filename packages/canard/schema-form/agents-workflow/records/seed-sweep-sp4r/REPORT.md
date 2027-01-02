# Seed sweep: gates-sp4r

Each family ran seeds 1–96 with 300 operations per seed from the requested package; the engine copy was not edited. The per-family `*-summary.txt` files contain every seed's own summary; per-seed logs and JSONL traces are beside this report.

| Family | Seeds run | Contract path served | Disagreeing seeds | First operation kinds |
| --- | --- | --- | --- | --- |
| gate | 1–96 | 96 | none vs reference | — |
| inject | 1–96 | 96 | none vs reference | — |
| ref (recursive) | 1–96 | 0 | refused, not counted | — |
| runa | 1–96 | 96 | none vs product | — |
| runarr | 1–96 | 96 | 27, 91, 94 vs product; known group A | batch: write + insert; push + remove |

All recursive seeds took `product:contract:ref`; each refusal and its product-vs-reference count appear in `ref-summary.txt`. Those counts do not compare the contract-path engine with the reference.

The runa and runarr runners compare against product, not directly against the reference. For all three array seeds, the first product difference is still the known group A misfit after an invalid item is moved within a batch; the prior `arr-events/REPORT.md` records reference readings agreeing with the copy for the reduced cases.

| Seed | First operation and address | First differing value: copy / product |
| --- | --- | --- |
| 27 | 21: batch, write `/a1`, insert `/a1` at 3; `/a1/4/p1` | `isMisfit=true` / `false` |
| 91 | 260: batch, write `/a0`, insert `/a0` at 0; `/a0/2` | `isMisfit=true` / `false` |
| 94 | 162: batch, push `/a1`, remove `/a1` at 2; `/a1/4` | `isMisfit=true` / `false` |

At those same boundaries, ancestor `misfits` lists also differ. Seeds 53 and 66, previously discussed in group B, had no product disagreement in this copy. No reference-interpreter verdict is inferred for the product comparisons beyond the prior reduced-case evidence.
