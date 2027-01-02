> 컴파일 시간의 조사입니다. 대상은 `a94736a45`입니다. 첫 두 색인(`AB.diff`)은 `80c2a8b0e`에 새로 써서 넣었고, 나머지는 [05로 넘어온 일](../../../CARRIED-OVER.md#컴파일-시간)입니다. 본문이 가리키는 파일 가운데 여기 옮긴 것은 `ABCDE.diff`뿐입니다.

# Why 18 templates can take 1.63 seconds at `a94736a45`
A template is shared only after its place is analyzed. Each use brings ordered declarations, ways, gate lists and sometimes a quadratic number of order questions.
At nine definitions in the extension chain, `findRootSite` compared 19,497,426 rank elements (40.5% of sampled time). Rebuilding layout order took another 14.1%. Indexing those two inputs cut the median from 1,629 to 646 ms.
At eight definitions with two extended names, 265 units generated 53,330 questions. Reusing ranks, placement, pair sets and condition lists and indexing answer inputs cut 3,917 to 2,623 ms. The current compiler still emits 42,752 order questions.
Start with [the two indexes](AB.diff). They also took the 20-kind tree from 211 to 95 ms. All three trials matched 548 model answers, eight order checks and the selected graph data on all 13 sizes.

## Measured

### Time inside `compileRoot`

Milliseconds, median of three separate runs per column. Each call received a fresh input and saved admission facts. The clock excludes imports, initial blueprint construction, `buildGraphInput`, the walk, graph comparison and mounting. It includes lazy calls from the compiler into the input. Templates count the root, as in `facts.size`. Places count requests to `openTemplate`, hits included.

| Family | n | Templates | Places | Original | [Rank only](A.diff) | [Rank + placement](AB.diff) | [All five changes](ABCDE.diff) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Two names | 3 | 43 | 86 | 157 | 160 | 185 | 156 |
| | 5 | 111 | 222 | 726 | 714 | 627 | 624 |
| | 6 | 151 | 302 | 1,227 | 1,067 | 937 | 902 |
| | 8 | 265 | 530 | 3,917 | 3,213 | 2,866 | 2,623 |
| Extends next | 5 | 10 | 10 | 73 | 60 | 57 | 50 |
| | 7 | 14 | 14 | 382 | 258 | 247 | 207 |
| | 9 | 18 | 18 | 1,629 | 833 | 646 | 604 |
| Tagged tree | 5 | 3 | 6 | 14 | 13 | 12 | 11 |
| | 10 | 3 | 6 | 35 | 36 | 27 | 28 |
| | 20 | 3 | 6 | 211 | 178 | 95 | 102 |
| Two groups | 5 | 5 | 10 | 17 | 16 | 15 | 15 |
| | 10 | 5 | 10 | 65 | 59 | 48 | 49 |
| | 20 | 5 | 10 | 331 | 350 | 172 | 183 |

The first two families are `names` and `extends` in `../step-02-closing/growth/forms.mts`. [trees.mts](trees.mts) preserves the supplied generators. Tagged branches have a constant `kind`, a number and `left` and `right` references. The two-group case has n kinds **per group**. Each expression names an expression and a statement through `left` and `body`. Each statement names both through `test` and `next`.

The machine was busy. For example, the three original two-group times at 20 were 331, 255 and 492 ms. Neither tree family enters the rank scan, so changes in the rank-only column there measure noise. Small inputs did not consistently improve. [Raw runs and counts](summary.txt) give the three observations in each column, then the medians and the percentage saved by the full trial.

### Where the time went

V8 inspector samples weighted by elapsed time, including garbage collection. The columns below are disjoint stack groups. Placement covers the input reader called from `listRootWays`. Rebind covers the owner construction in `bindTemplateRoot`. Selection excludes `findRootSite`. The last column includes field construction, finalization and other work.

| Form | Lazy buildLayout | Rebind | Placement | findRootSite | Other bindTemplateRoot | Other selection | bindPlaceAnswers | Garbage collection | Rest |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Names 6 | 29.2% | 4.7% | 5.2% | 11.5% | 11.6% | 11.6% | 8.2% | 12.7% | 5.4% |
| Names 8 | 15.0% | 4.2% | 7.2% | 18.7% | 10.0% | 4.5% | 13.9% | 17.2% | 9.3% |
| Extends 9 | 10.7% | 1.4% | 14.1% | 40.5% | 7.1% | 6.5% | 7.9% | 6.6% | 5.2% |
| Tree 20 | 18.6% | 5.1% | 35.2% | 0.5% | 7.8% | 6.6% | 8.9% | 9.9% | 7.3% |
| Two groups 20 | 22.4% | 6.5% | 33.4% | 0.0% | 9.7% | 5.6% | 8.3% | 5.5% | 8.6% |

The first profile, Names 6, spent 55.4% in `compilePropertyRegion` including 31.2% in `compileChildren` and 24.2% in opening templates. At Names 8 the cost spread out. Within the 13.9% in `bindPlaceAnswers`, `addAnswer` alone cost 5.0% of total time. Across callers, `bindPlaceOrder` cost 3.8%. At Extends 9 the full trial reduced the inclusive share of `findRootSite` from 40.5% to 8.5% and `readLayoutPlaces` from 14.1% to 1.7%. See [parts.txt](parts.txt), [the profile reader](parts.mjs) and the adjacent `.cpuprofile` files. Percentages use 3,373, 1,817, 254 and 310 retained samples for the four largest cases respectively. Treat the short profiles as approximate.

Separate wall clocks around the input callbacks show how much is left even if the layout work costs nothing. Each cell gives original / full trial in milliseconds from one instrumented run. Subtraction removes `owner.layout()` in `compileChildren`, `readLayoutPlace` and `rebind`. The remainder still includes rank rebasing, order comparisons and garbage collection outside those calls.

| Form | Total | Lazy layout | Placement | Rebind | Remainder |
|---|---:|---:|---:|---:|---:|
| Names 8 | 3,584 / 2,565 | 703 / 680 | 325 / 43 | 160 / 175 | 2,396 / 1,667 |
| Extends 9 | 1,665 / 641 | 213 / 182 | 268 / 6 | 36 / 27 | 1,148 / 426 |
| Tree 20 | 180 / 126 | 35 / 42 | 79 / 3 | 10 / 9 | 57 / 71 |
| Two groups 20 | 371 / 229 | 85 / 68 | 119 / 6 | 22 / 22 | 145 / 134 |

### What grew

These are maxima at one place. Paths count distinct authored contribution addresses. Inputs include all copies and overlays. Heads start ways before `repeatSite`. Sites include the optional second site. Gates count the longest contribution list. Questions include order pairs.

| Family and n | Paths | Inputs | Heads | Sites | Ways per site | Inputs per way | Gates | Questions | Order pairs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Names 3 | 9 | 48 | 12 | 6 | 4 | 4 | 3 | 23 | 15 |
| Names 5 | 15 | 80 | 20 | 10 | 4 | 4 | 3 | 59 | 45 |
| Names 6 | 18 | 96 | 24 | 12 | 4 | 4 | 3 | 83 | 66 |
| Names 8 | 24 | 128 | 32 | 16 | 4 | 4 | 3 | 143 | 120 |
| Extends 5 | 14 | 128 | 21 | 8 | 8 | 10 | 9 | 39 | 28 |
| Extends 7 | 20 | 320 | 43 | 12 | 12 | 14 | 13 | 83 | 66 |
| Extends 9 | 26 | 640 | 73 | 16 | 16 | 18 | 17 | 143 | 120 |
| Either tree 5 | 16 | 60 | 10 | 6 | 5 | 11 | 3 | 11 | 0 |
| Either tree 10 | 31 | 220 | 20 | 11 | 10 | 21 | 3 | 21 | 0 |
| Either tree 20 | 61 | 840 | 40 | 21 | 20 | 41 | 3 | 41 | 0 |

Across all places, the two expensive families do different work. “Rank steps” counts actual numeric equality tests in the final prefix search. “Layout rows” sums the lengths passed to the placement reader once per head. “Pair scans” counts enclosing order questions visited by `bindPlaceOrder`. “Gate calls” includes recursive prerequisites, existing decisions and answers from outside.

| Form | Inputs | Input gates | Questions | Order pairs | Rank steps | Layout rows | Pair scans | Gate calls |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Names 3 | 3,144 | 5,604 | 1,518 | 912 | 195,888 | 33,032 | 12,786 | 21,738 |
| Names 5 | 13,928 | 26,084 | 9,602 | 6,880 | 2,006,664 | 249,928 | 279,850 | 134,200 |
| Names 6 | 22,696 | 42,980 | 17,854 | 13,392 | 4,326,828 | 489,416 | 793,632 | 246,392 |
| Names 8 | 53,896 | 103,556 | 53,330 | 42,752 | 17,014,052 | 1,566,216 | 4,670,976 | 722,818 |
| Extends 5 | 1,144 | 4,156 | 344 | 237 | 367,890 | 23,034 | 6,479 | 12,747 |
| Extends 7 | 4,106 | 20,156 | 1,056 | 823 | 3,566,912 | 171,448 | 52,233 | 69,005 |
| Extends 9 | 10,732 | 65,384 | 2,384 | 1,977 | 19,497,426 | 766,510 | 228,411 | 242,167 |
| Tree 20 | 5,040 | 13,200 | 246 | 0 | 0 | 201,600 | 0 | 25,282 |
| Two groups 20 | 8,400 | 23,120 | 410 | 0 | 0 | 336,000 | 0 | 43,704 |

### Agreement and limits

I used one `git archive a94736a45` extraction of the package, root manifest and TypeScript base configuration, linked the workspace dependencies, and ran Node 26.15.1 with `--import tsx` from the archived package. No repository edits, Vitest, full groups, builds or type checks. Each experiment started from the archived sources. [run.mts](run.mts) uses a 45-second limit per operation, separate processes for Names 8 in the timing series and a 2,000 MiB old-space cap. Profiles, counters, phase clocks and the three timed runs are separate. The first complete timing run has split files such as `base.jsonl` and `base8.jsonl`. [summary.py](summary.py) checks graph hashes, template counts and field counts before printing medians.

The level walk from the step-02 worktree produced ten saved answers. Two preliminary walk batches hit the heap limit at Extends 7 and Two groups 20. I used the Extends 5 rule (every D's `a`) at 7 and 9 and the four representative properties from Two groups 10 at 20. The remaining facts follow from the presence of gates and absence of untagged alternatives (`opensSourceRoutes=false`, empty `alternativeBearers`). I independently checked all 13 sets against the authored cycles from `growth/sets.mjs`. Recompiling those three cases with **all** cycle properties, including all 80 in Two groups 20, gave identical graph fingerprints ([cycles.log](cycles.log)). This checks the compiler inputs for these forms only. A combined profile of Names 6 then 8 also exhausted the heap. Names 8 succeeded in isolation.

- The repository's `tools/model-scenes/compare.mts` matched all 48 rows of `../review-joint-tip/cases.answers.jsonl` and the first 500 unchanged rows of `numeric.answers.jsonl` on the original and each trial. Zero differences and zero refusals. Before/after reports were byte-identical. See `cases-*.json`, `sample-*.json` and [first500.jsonl](first500.jsonl).
- [order.mts](order.mts) asserted four thrown-handler report sequences (target and local declarations, shared list rows, recursive parent first and recursive child first) and four combinations of gates around D, E, D. The winning defaults were 2, 1, 1, 2. Serialized outputs including key order matched [the original](order-before.jsonl) byte for byte.
- [fingerprint.mjs](fingerprint.mjs) compares ordered graph data including region links, coordinates, reads, answer lists, pairs, roots, selected declaration paths, guards and gate hosts. It omits executable closures, object identity and some graph fields. The large synthetic forms were compiled only. The checks do not establish general equivalence.

## Read from the code and inferred from the counts

Paths start at `src/core/engine/processes/calculate/processes/prepare/utils/compileGraph/utils` unless stated otherwise. The bounds below describe loops, with expected constant-time map access. They are independent of clock speed. Sum per-place costs over all requests P, including hits, and per-unit costs over T distinct units. Let C be input contributions at a place, H the number of way heads, S the sites, W the largest ways per site, G the maximum gates per input, R the maximum rank length, Q the order pairs and U the enclosing unit's order pairs. A way can carry many contributions. The total volume of their gate lists is at most C × G before the first-site copy.

### Multipliers and what can be shared

1. **Ranking.** `findRootSite` runs for heads in `listRootWays` and contributions in `bindSelectionPlan`. It returns immediately without order questions. Otherwise it first rebases through the parents, then scans the enclosing unit's S₀ roots for the longest prefix. For L lookups the final scan costs O(L × S₀ × R). Actual work is the sum of the matched prefix lengths and first mismatches, with a length check that can skip a root. The maximum tested rank lengths were 38, 58, 66, 86 for Names and 110, 210, 342 for Extends. At Extends 9 there were 12,576 searches for 6,288 distinct (unit, rebased rank) inputs. Names 8 had 65,120 for 29,600. A trie built once per unit costs O(sum of root lengths + L × R) and space proportional to distinct prefixes. The counter replay saw 3,962 nodes and 1,834,896 probes instead of 19.50 million comparisons in Extends 9, and 45,632 nodes and 3,003,616 probes instead of 17.01 million in Names 8. Rebasing itself remains. A cache by authored path alone would return the wrong root at a different use.

2. **Placement.** `listRootWays` asks `buildGraphInput/buildEdge.readLayoutPlace` for every head. It does an identity search in the edge's declarations and asks the blueprint's `readLayoutPlaces` to order the same node again. For D declarations, H calls can scan H × D rows and sort them at cost O(H × D log D) plus comparison cost. Extends 9 made 1,223 requests of 17 nodes (766,510 rows versus 10,092 once per node). Names 8 made 13,474 of 530 (1,566,216 versus 53,896). Tree 20 made 240 of two (201,600 versus 1,680). The second index in [AB.diff](AB.diff) lives in the input adapter, outside `compileGraph`. It leaves blueprint generation and the walk untouched. It computes the map once **per edge**, taking O(D log D + H) for own declarations, O(D) retained space per queried edge, and keeping the original fallback for a parent-addressed contribution. Distinct edges can share a node, so the per-node figures are a lower bound. An author can scope the table to compilation to avoid keeping it on the edge.

3. **Root sites and template keys.** `listRootSites` groups H heads, tests S(S−1)/2 pairs with `dependsOnPlace`, then chooses the next available site repeatedly. The slices alone copy Θ(S³) references across that last loop. The undecided-order test can examine O(S² W² U) enclosing pairs before short circuits. `isDivided` also consults that relation. At Names 8 there were 49,080 site pairs and 5,064,160 actual enclosing-pair tests in `isUndecided`. At Extends 9 there were 2,085 and 220,072. The separate polarity and implication tests can also scan way lists and compare gate names. A per-unit relation indexed by the unordered pair of roots would answer the Boolean part in constant expected time. It cannot replace the ordered list used to allocate gates.

   `bindTemplateRoot` constructs the shapes, relative setting priorities, order questions, key and rebound owners *before* `openTemplate` checks the key. Key serialization is linear in bytes written (4,244,144 characters for Names 8). Of 530 requests, 266 hit an existing template, covering 28,544 input contributions. Extends 9 had only one hit in 18 requests. Deferring rebind on a hit is tempting, but `rebindNode` appends a node and carries declaration evidence. I left this intact. Each hit still needs the place's conditions, chosen ways and users.

4. **Questions and gates.** `listOrderQuestions` tests Θ(S²) candidate pairs and emits Q ≤ S(S−1)/2. For each tied pair it copies a descriptor and a list reference per way on each side, Θ(Σ(w_left + w_right)), bounded by 2QW. `bindPlaceAnswers` then traverses the gates in these lists plus own, applicability and chosen-way lists. The order part alone is O(QWG) before prerequisite recursion. `createOwnQuestions` traverses contribution gate lists and can copy O(CG²) elements when building distinct prefixes. `createQuestions` scans for duplicate list names, quadratic in list count in the worst case. For J lists of at most G gates, `joinLists` can spend O(J²G²) comparing subsets, plus checks of shared decisions and prerequisite traversal. At Tree 20 and Two groups 20 it took 6.0% and 5.5% of sampled time. `collectSelectionRows.needsStaticKinds` also compares contributions pairwise, at most O(C²G²) per candidate edge. Its inner facet visits were 830, 6,155, 48,305 as the single tree doubled in size.

   At Names 8, 398,034 list visits used 26,834 distinct list objects within a place. The gates in those lists numbered 583,798 versus 51,778 once each. Extends 9 gave 39,794 versus 5,365 lists and 143,729 versus 32,692 gates. The full trial caches successful coordinate lists per place and identity. Arrays retain their positions and multiplicities, including the two-way test. `bindGateOccurrence` already shares decisions by host and name and memoizes definitions. Its 722,818 calls at Names 8 created only 4,002 ordinary gate occurrences. Of the calls, 682,396 took the answer path. Extends 9 created 152 ordinary gates in 242,167 calls. Calls are a poor proxy for the number of new decisions.

5. **Answer dependencies.** `bindPlaceOrder` filters all U enclosing pairs for each requested list of K roots, O(UK) per query because both membership checks are linear. This runs once per order answer and also for selections and chosen ways. Names 8 made 44,076 calls for 6,649 distinct (unit, root set) inputs. The 4,670,976 pair scans represent 49,353,244 array positions in the short-circuited membership tests. The full trial canonicalizes membership only, O(K + k log k) for k distinct roots, and filters U once per new set using constant-time membership. Replaying the sets reduced scans to 706,752 and constructed pairs from 988,416 to 136,560. Extends 9 reduced scans from 228,411 to 14,856. For an additional bound, index the enclosing questions once and enumerate only selected pairs in original question order when sparse. The measured distinct sets at Names 8 contain 148,192 candidate pairs. I counted these candidates without implementing this index.

   Finally `addAnswer` looks up the index of each needed occurrence in the distinct inputs. For M needed gates and V distinct occurrences, O(MV) becomes expected O(M) by assigning positions at first encounter. Names 8 had 1,417,638 needed gates and 21,795,230 index positions. Extends 9 had 227,669 and 7,636,310. Keeping one position per occurrence must preserve each gate's own polarity.

### How to read the families

These scaling estimates combine the measured shapes and the loops above. Extrapolation to larger n remains unverified.

- **Names** had about 4n² units and exactly two requests per unit. The maxima were S = 2n, H = 4n, C = 16n, W = 4, G = 3. Q reached S(S−1)/2. With ranks growing roughly as n, the scan can cost O(Pn³), and filtering enclosing pairs for every pair answer can cost O(Pn⁴) even with bounded ways. The emitted questions themselves approach O(Pn²). The order table is substantial even after indexing.
- **Extends** had T = P = 2n, S up to 2(n−1), H up to n(n−1)+1 and runs up to 2n contributions. C grew as 128, 320, 640, consistent with cubic growth. Gates reached 2n−1 and ranks 4n²+2n. At those widths the prefix loop can reach O(n × n³ × n × n²) = O(n⁷), and the placement reader can touch O(n × n² × n³) = O(n⁶) rows before sorting. Increasing n from 5 to 9 multiplied templates by 1.8, actual rank comparisons by 53 and layout rows by 33. The measurements do not require exponential template growth to explain the times.
- **Trees** kept P = 6 or 10 and Q = 0. Each place had 2n heads and 2n(n+1) input contributions. Placement therefore visited 4P n²(n+1) rows, cubic despite constant template count. The input width still grows quadratically after the placement fix. In the full trial lazy layout accounted for 29.0% and 32.8% of the two largest tree profiles.

### What the author should preserve

I would take A and B first. C (root-set reuse), D (answer positions) and E (bound lists) in [the larger trial](ABCDE.diff) are separate options when pair answers dominate. Extra tables trade allocation and retained memory for fewer scans. The full trial still took 2.62 seconds at Names 8. None of these changes eliminates the cost of materializing genuinely distinct places, ordered answers or the layout itself.

- Follow `prepare/DETAIL.md` sections `template-place` and `blueprint-input-order`. Translate the rank through each holder before matching. Take the longest prefix and the first index on equal lengths. Preserve the bare-reference sentinel and no-order result. The first layout way sets key order even if closed. The last applying declaration wins single settings, with reference-site priority at a tie. The first applying type, alternative-only settings and the second site for multiplicity remain separate.
- Preserve the sequence of first gate requests, refusals, pairs and reports. Iterate original questions to allocate answers. Keep host, polarity, field authority, prerequisites and cycle separation. Retain authored evidence and declaration IDs. Handler ranks follow the actual place and ties use address order. Sharing lists across places, or interning by a path string, loses that information. Extra caution is warranted for row gates because `raiseHost` creates fresh objects. The trial shares internal coordinate arrays and pairs, so object identity and unusual cycle cases deserve review before adoption.
- Keep the existing template key and registration before descent. Candidate boundaries, accepted kinds, layout order, declaration shape, relative settings, field-only and implied answers and order questions determine sharing. Absolute depth, expanding rank prefixes and the caller's gate identities must stay out. A hit still registers that use. The trials left the walk, blueprint layout algorithm and key untouched. Unit counts matched throughout, and the full trial preserved the measured place counts.


