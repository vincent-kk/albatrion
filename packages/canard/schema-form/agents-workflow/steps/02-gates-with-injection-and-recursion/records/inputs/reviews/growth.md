> 대상은 `4106b500e..be73f986e`입니다. 막은 폼 여덟은 모두 열립니다. 가장 느린 `diamond12.json`이 23.7초에서 프로세서 시간 2.6초가 되었습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Step 02 growth review

**Block on the construction limit at `be73f986e`.** A page with 21 kinds of block and a numeric span on each child fails at construction. A title alone is enough at 31 kinds. In the other direction a 2,752-byte form with six levels of ordinary properties opened in 20.253 seconds with every counter at zero. Both results stem from keeping a separate copy of the same target for each way to it. The earlier diagnostic regression at `f07c967ca` is repaired. I found no value, key order, event or handler report regression on the 1,500 new forms, and no reachable internal error.

## Ran — one growth problem on two routes

[detail21.json](detail21.json) is the smallest failing page I measured in bytes. It has one object definition B with a numeric discriminator and 21 tagged branches. Each branch gives `children` an array of `{"$ref":"#/$defs/B","properties":{"span":{"type":"number"}}}`. The root references B. Only the tag constant changes between branches. [20 branches](detail20.json) opened, with 26,400 charges. At 21, `buildFieldNodeTree` threw `SCHEMA_FORM_ERROR.BUDGET_EXCEEDED` before mounting, with `{"phase":"compile","schemaPath":"#/$defs/B/oneOf/0/properties/children/items","count":30429,"limit":30000}`. Just two combinations incurred that charge. The blueprint and scan each charged zero. A variant with a different numeric field per branch gave the same counts.

[fixed31.json](fixed31.json) states only `title: "Block"` beside each reference. One combination cost 31,713. Removing just that title ([simple31.json](simple31.json)) gave 0 charges and opened in 86 ms. With 30 titled branches the charge was 28,800. The form need not have a large value. I also reproduced refusal at a null root for the nullable [edited21.json](edited21.json).

### Measured limits on the repaired tree

Each success below ran alone in a fresh Node process. Time covers tree construction and mount, excluding module imports. Memory is peak resident size of the whole process, including Node and the TypeScript loader, in MiB. Each time is one observation on a shared machine. The three counts are blueprint, scan and compiler charges on the **successful** size. An open-ended size is the largest tested here, with no claim about the next size. The four adjacent refusals are actual runs. [Measurements](measures.jsonl) also include exploratory runs, where several forms in one process share a high-water mark.

| Family and unit | Largest opened | ms | MiB | Charges | First refusal and count |
|---|---:|---:|---:|---|---|
| simple, block kinds with one bare child list | ≥150 | 815 | 489 | 0 / 0 / 0 | none observed |
| title, one list with a child title per kind | 30 | 1,800 | 487 | 0 / 0 / 28,800 | [31](title31.json) at 31,713 |
| detail, one list with a numeric span | 20 | 2,186 | 739 | 0 / 0 / 26,400 | [21](detail21.json) at 30,429 |
| section, two lists with row and column fields | 16 | 3,273 | 948 | 0 / 0 / 27,648 | [17](section17.json) at 32,946 |
| multi, two lists with child and footer titles | 24 | 2,868 | 573 | 0 / 0 / 29,952 | [25](multi25.json) at 33,750 |
| lists, two bare child lists | ≥150 | 1,281 | 541 | 0 / 0 / 0 | none observed |
| expr, one literal and the remaining binary operator kinds | ≥105 | 3,069 | 651 | 0 / 0 / 0 | none observed |
| rules, and/or/not plus leaf kinds | ≥300 | 319 | 378 | 0 / 0 / 0 | none observed |
| menu, conditional flags per recursive item | ≥500 | 168 | 342 | 0 / 502 / 0 | none observed |
| schema, conditional schema extensions beyond the base keywords | ≥65 | 1,852 | 806 | 137 / 17 / 140 | none at construction |
| shared, definitions used under two conditions | ≥300 | 193 | 349 | 0 / 0 / 0 | none observed |

The schema editor uses lists for schema collections and named properties. Its finite input ends `items`, `not` and `additionalProperties` with null. An initial run that supplied unrelated block data and left recursive ends unspecified constructed successfully, then hit the separate `phase: "structure"` settlement budget at mount. I retained that run in the log. It is outside the compile counts.

The adjacent failing page sizes fit n²(n+2) for title, 3n²(n+2) for detail, twice each for the corresponding two-list cases. This is a description of these samples. The 24-kind multi case opened only 48 charges below the limit. I rechecked all four refusals without the scratch counter probes. Code, path, phase, count and limit matched, including `#/$defs/B` for both two-list cases. The next independent numeric form mounted with cost 42 after every refusal. Further duplicate runs gave the same results for the blueprint limit (step 20, D0, 30,006), compiler limit (ring 9, D3, 30,016, including reversed definition order) and the supplied endless-combinations fixture (A, 30,043). Ring 8 compiled with 25,088. I did not isolate a scan-only refusal.

[diamond12.json](diamond12.json) has 12 consecutive definitions, two conditional fragments per level, both giving the same `next` property the next reference. It has 2,696 bytes. At depth 10 graph compilation took 1,344 ms. At 12 it took **23,698 ms**, including 11 ms in the blueprint, at 636 MiB, with 26 blueprint nodes and one graph. This synthetic generator reads an undeclared `/mode`. To check an ordinary declared input as well, [fan6.json](fan6.json) reads a numeric `./kind` at each level, with six choices at the top and four at each of five lower levels. It constructed and mounted in **20,253 ms**, at 571 MiB. Four choices at all six levels took 8,246 ms. Both families charged 0 / 0 / 0. No timeout was scored as a result.

### Read — why the same cost is charged differently

Paths here start at `src/core/engine`. C denotes `processes/calculate/processes/prepare/utils/compileGraph/utils`, B denotes `processes/compile/buildNodes/utils`.

- `B/declarations/collectDeclarations.ts:119–123,157–177` gives a reference with a sibling a holder, aligned rank and hop vector. `C/bindTemplateRoot/utils/listBareReferences.ts:15–24` excludes priority-bearing references from the bare set. In `listRootWays.ts:35–49,65–78` only a bare reference splits off its same-rank target. Otherwise the target remains in the run named by that particular reference site. `listRootSites.ts:30–50` groups by that address. In a child list the same B and all its fragments therefore travel with each branch. `C/bindTemplateRoot.ts:60–96,105–128` builds the shape and rebinds the owners before the template lookup.
- `C/openTemplate.ts:32–49` charges a new template for **all input contributions**, including copies, after binding. `foundations/utils/repeats/createRepeatCounter.ts:19–26` exempts a batch containing any fresh address. It increments the diagnostic frequency once per distinct address but charges the full batch length. This explains why the message can name one combination while charging tens of thousands of declarations.
- In a plain property chain, `C/compileSelectionField.ts:41–53` and `C/compileChildren.ts:37–66` descend inside the same unit. Neither a row nor a recursive property opens a template. The blueprint bounds its inspection with `B/layOutTemplates.ts:52–67` and the scan with `C/readAdmissionFeatures/mergeWays.ts:18–33`. Actual child materialization still takes the full owner layout. Repeated conditional ways multiply before the next field and this compiler counter never runs for them.

**Smallest repair to pursue, by reading only.** Give a shared target its own site even beside a setting, keep each referring declaration separate, and keep the ways as place data. Bind the shared descendants once. For an ordinary child where duplicate ways first meet, carry their conditions into the same representation before expanding the next layout. Keep the safety guard for genuinely distinct work. Raising the cap alone leaves the diamond untouched.

I see no requirement to duplicate the **target body**. A single winning handler rank alone cannot replace the ways. `C/bindInjectionDeclarations/bindPlacedRanks.ts:29–55` already records per-way guards, root, position and rebased rank, but `C/bindInjectionDeclarations.ts:42–57` sets this up only for forms with handlers. The following information must remain available even without a handler.

1. The first layout way sets field order even when closed. The first applicable declaration can set type, and a second applicable way matters for alternatives or an intervening type. Keep `bindTemplateRoot.ts:61–76,95–104`, `listRootSites.ts:36–49`, `isDivided.ts:17–35` and `repeatSite.ts:10–13` semantics. Preserve the place-dependent pair answers for interleaved ways.
2. A setting has its own winner. `foundations/utils/selection/orderReferenceSettings.ts:22–45` only permutes slots belonging to the **same holder**. `compareReferenceSettings.ts:14–18` orders them by aligned rank, then reverse hop vector, so the outer declaration wins a tie. A single global last rank loses interleaved holders and can put a target above its local override. `processes/calculate/structures/contract/utils/declarations/pickSuppliers.ts:26–40` chooses each of default, formula, watch, injection and omission flags independently. A way that supplied no default cannot erase a default merely because it ranks last.
3. Carry those priorities per applicable way, including inherited priorities below it, and keep their relative order or equivalent place answers in the sharing and selection keys. `describeSettings.ts:14–34` describes only the ranked representative today. `C/compileSelectionField/readSelectedFacts.ts:26–60` interns facts by ordered selection. If two places can choose the same coordinates with different setting winners, they need distinguishable answers there. A global change that simply treats every reference as bare would discard this evidence. I made no implementation trial.

## Ran — values, events and reports

The [generator](forms.mjs) made 1,500 distinct serialized schema and injection pairs without using the stored answer tables. A and B refer to one another, sometimes through C. The crossings include nullable objects, lists, tuples, mixed routes, conditional pieces and fields, tagged choices, untagged `oneOf` and `anyOf`, shared references, numeric formulas and numeric injection across the definitions. The 250 families each have four or eight permutations of definition, property or fragment order. The [Lean answers](forms.answers.jsonl) agreed by value within every family after normalizing object key order.

The specified built tool answered the load and three numeric inputs on every form, 6,000 readings with zero discards. I ran `node --import tsx tools/model-scenes/compare.mts` on that same table at [4106b500e](forms.before.json), [f07c967ca](forms.after.json) and [be73f986e](forms.repaired.json). Each matched 1,500, differed on 0 and refused 0.

[observe.mts](observe.mts) replayed each form normally and with throwing handlers. It captured serialized value and output order, ordered live field traversal and identity observations, subscription types and payloads after discovery, handler calls and ordered error codes, paths and messages including nested reports. The files include digests of frames, fields and events. Normal runs recorded 38,124 field notifications and no errors. All 1,500 throwing runs produced reports. The [before](forms.before.jsonl), [original review](forms.after.jsonl) and [repaired](forms.repaired.jsonl) records were byte-identical. This checks order across versions for the same authored form. A property permutation may intentionally change key order. It does not assert equal key order across different schemas or measure a minimal recomputation set.

## Ran — diagnostics and the repaired regression

[diagnostics.mts](diagnostics.mts) varied one or two invalid declarations, missing references, bad expressions, invalid field targets and advisory keywords in and below repeated definitions through objects, lists and tuples. It compared the collector sequence by code and schema path, plus the first thrown error. All 2,916 rows matched across trees. [cross.mts](cross.mts) put the same pair of references in opposite orders at two depths, with plain definitions, self-reference and mutual recursion. Of 768 rows at `f07c967ca`, **66 first errors and 24 warning sequences** differed from `4106b500e`. At `be73f986e` all 768 matched byte for byte, as did the 15 [smaller variants](tiny.repaired.jsonl).

The smallest reproduced pair is `errors0` in [before](tiny.before.jsonl) and [after](tiny.after.jsonl). The root's first field `deep.p` combines X then Y. Its later `p` combines Y then X. X.x has type `bad` and Y.y has an unknown control `bad`. The old and repaired versions report `UNKNOWN_JSON_SCHEMA` at `#/$defs/X/properties/x`. The reviewed tree reported `UNKNOWN_GROUP_KEY` at `#/$defs/Y/properties/y/controls/bad`. With warnings instead, `warnings0` reported the discriminator on Y before the dependency on X. With a single contradictory x type, `conflict0` blamed X instead of Y.

**Read.** At `f07c967ca`, `B/layOutTemplates.ts:36–47,69–78` used the nearest representative of an unordered variant when restoring the first authored use. The remedy is present at `be73f986e`. `B/references/getTemplateKey.ts:41–60` retains the distinct arrangement and `B/layOutTemplates.ts:135–164` lays out that first authored order separately when necessary.

### The remaining crossed forms

I replayed the supplied generator from seed 300000 for 4,188 forms with planted mistakes and 1,707 clean forms. The original ranges were unavailable. This replay produced five and **three** differing cases, so I judged all eight. [Inputs](seven.jsonl) and [evidence](seven-verdicts.jsonl) include every root property and definition permutation tried, two levels of inlining with deeper references retained, a finite expansion ending in nullable types, and a projection to each path below. In every case the projection has two unconditional, incompatible declarations. A value can reach the slot without any gate choice. Both engines refuse the expansions and projections with `ALL_OF_TYPE_REDEFINITION`. Inlining can move the diagnostic to an earlier occurrence or to an inline address.

| Seed | Modes | Reachable slot | Incompatible types | Move after m in the old root |
|---|---|---|---|---|
| 300085 | both | `/p1/n/n/next/0` | Z number vs X object or null | p1 |
| 300272 | both | `/p1/n/n/1/o/next/0` | Y number vs Z object or null | p1 |
| 300580 | both | `/p1/n/n/n/both/0` | X number vs Y object | p1 |
| 302721 | mistakes | `/p2/n/n/n/o/s` | X number vs Y object | p2 |
| 303883 | mistakes | `/p1/o/both/0` | Y number vs X object | p1 |

The array cases put the number in one branch's tuple prefix and the object in another branch's list items. In the original order the old blueprint built seven cases and diagnosed a missing child target in 302721. Moving the indicated property first after m made it reject each at the exact address of the new engine. Reordering definitions alone had no effect. These refusals are correct.

## Ran — internal errors

[800 extra compilations](stress.jsonl) combined mutual references, row and tuple positions, direct and enclosing conditions, tagged and untagged choices, injected values, formulas and duplicated references under a second condition. All compiled. Neither these nor the 1,500 replays reached a cycle inside a unit or a lost gate host or prerequisite. The checked throw sites are `C/assertExpandable.ts:28–36`, `C/bindDirectGate.ts:54–59` and `C/compileSelectionField/bindGateOccurrence.ts:41–45`. This is empirical coverage, not a proof of unreachability.

## Read — lifetime of the two indexes

- **Rank prefixes.** `C/openTemplate.ts:40–68` creates root ranks only on a miss, with the bare sentinel `[-1]`. `C/findRootSite.ts:33–54` skips the index without order questions, rebases through the actual parents and then walks the longest matching prefix. `findRootSite/indexRanks.ts:11–23` keeps the first equal rank, including an empty prefix. The trie owns numeric map keys and root indices. Replacing or reordering the unit's root ranks in place would stale it. Rebinding produces owners for a new request, never rewrites an existing unit's rank array, and a hit records the new place separately. No explicit clear. The trie belongs to the compilation unit and is eligible for collection with it. `C/compileRoot.ts:92–99` publishes graphs, facts, sites and the input. Handler placement can keep the rank arrays through `bindPlacedRanks.ts:48–56`, with no trie reference.
- **Layout places.** `prepare/utils/buildGraphInput/buildEdge.ts:44,61–69,81–83,102–119` gives each edge a lazy map. `indexLayoutPlaces.ts:14–20` keys by the identity of an own declaration, first index on duplicates, and uses the aligned node declaration's id. Parent-addressed contributions fall back to their position in the contribution list. Replacing or permuting the two aligned lists or changing existing layout ids in place would stale it. Rebind copies declarations and layout ids, creates a new child binding and calls `buildEdge` again. The returned wrapper preserves authored evidence and takes its lookup closure from that fresh edge. Deferred construction appends new ids and rolls back only the failed range (`B/children/deferNodeChildren.ts:29–50`).
- A queried edge retains the map's declaration keys and numeric places for its lifetime. The temporary ordering map from `readLayoutPlaces` is not stored in this index. There is no compilation-end flush. Live facts, candidates and the graph input can keep edges and their maps alive. `prepare/utils/buildGraphInput.ts:18–44` uses a weak blueprint key, while the result's `ranks: input` is a strong reference. Garbage collection reclaims maps with unreachable edges. These are source-level ownership conclusions, with no heap-retention experiment.

## Scope and reproduction

I used one disposable engine tree under this directory, created from the requested Git archive and linked to the checkout dependencies. Version changes reused this tree. The additional crossed review used the supplied archived engine bundles and checked the new outcomes against the repaired TypeScript source. The scratch runners with package-relative imports ran from the archived package. [families.mjs](families.mjs) and [more.mjs](more.mjs) supply the size series. [measure.mts](measure.mts) records `process.resourceUsage().maxRSS / 1024`. For instrumented runs each new counter pushed a stats record to `globalThis.scores`, accumulating call count, total submitted addresses, maximum batch length and the existing count immediately after its increment. No limit or decision changed. Uninstrumented runs show `observed: false`.

No Vitest, whole groups, model build in the copy, source repair, commit or push. I did not replay the author's bulk answer or graph tables. The original archived step had no `CLOSING.md`. Timings, named refusals and model values above come from runs. The suggested repair, memory ownership and implementation causes come from reading.
