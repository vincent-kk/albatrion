> 대상은 `0eeef4dcd`에 `dc5077c0f`의 수리를 더한 엔진입니다. 새 지적은 없습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Reaching the same form by different inputs

**Verdict. No new blocker in the cases tested.** With the requested lifetime repair applied to `0eeef4dcd`, the engine agreed with Lean on 5,819 distinct input histories and 32,760 readings including mounts. No history in the seven answer files was refused, skipped or left unanswered. I saw no crash or failure to terminate. The cycles used to exercise rollback ended at the specified limit.

## Findings

`life-3-short` is present in `0eeef4dcd` and fixed by `dc5077c0f`.

I found no other discrepancy requiring a repair or a comparison against `fda7514ed`. The claim holds for the current readings and common follow-up inputs tested here, subject to the history rules below. These counts describe a designed sample. They do not estimate a failure rate in deployed forms.

## Which code ran

I used a single archive of the package at `0eeef4dcd` with the checkout's dependencies. I then applied only the change to `installInitial.ts` from `git diff 6d2d8f3db dc5077c0f` in that copy. The five previous examples in `prior.answers.jsonl` ran on both versions. The original results are in `prior.initial.json` and the rerun in `prior.compare.json`.

| Answer file | Distinct histories | Readings | What the comparison covers |
| --- | ---: | ---: | --- |
| `matrix.answers.jsonl` | 3,498 | 20,616 | Operations inside a row |
| `other.answers.jsonl` | 264 | 1,542 | Additional changes of type |
| `reached.answers.jsonl` | 800 | 7,840 | One path per schema, followed by seven probes |
| `loads.answers.jsonl` | 800 | 800 | A direct load for the same schema and target |
| `turns.answers.jsonl` | 432 | 1,728 | Row and nested field transitions between object and array, with moves and a handler |
| `long.answers.jsonl` | 20 | 220 | One cycle per long run and a separate load of the held data after input 1,000 |
| `prior.answers.jsonl` | 5 | 14 | Selected examples from the previous reviews |

I used the checkout's built `answers.mjs --file` and the copy's `compare.mts --report`. I checked the input sequence of every saved answer against the submitted history. I compared the model's own readings and output for each pair in `loads` and `reached` at the point of convergence, and for each cycle and final load in `long`. All 810 pairs agreed. Counts in this table exclude repeated runs, validator cases and paths checked only by comparing engine outcomes and node trees. The full data are in `summary.json`.

All model requests finished before the pause on new queries. I checked the saved schemas independently. All 314 occurrences of `oneOf` specify a discriminator, and none uses `anyOf`. The 300 validation schemas likewise each have a discriminator. The check is in `alternatives.json`.

## What I ran

### The same state reached by different inputs

I selected 800 distinct schemas without replacement from 1,024 combinations. I varied the gate at a child, the formula, nullable input, empty string and trailing output rules, layout order, a conditional requirement, recursion through a child array and another occurrence of the row definition. Every form had a formula, a handler, an inactive state, a condition on the array and a shared definition. The random streams use 32-bit xorshift with seeds `0x7b8c1eaa` for the paths and `0xa415ca92` for the matrix. I checked distinct schemas for these 800 and distinct schema, handler, initial value and operation tuples for the matrix, ignoring case names.

For each form I mounted the target directly, wrote the control and list separately in either order, hid and reopened the list, built the list by pushing the second row and inserting the first, reset a changed form, and discarded a merge before the two writes. The discarded merge both replaced rows and started a numeric handler cycle. I required an actual budget report. I also stopped a call during the list write and retried it.

Each of the seven uninterrupted or discarded routes received the same eight further inputs. A handler wrote a valid value and a missing array position in the same return. Then I closed and opened the list, fired the handler again, removed and inserted a row, changed a row operand and wrote an unrelated field. This checks a held value after it becomes visible and the observation a later write uses. I compared the ordered pre- and post-input readings and the event records of the same probe. A load and an insert can legitimately emit different events before that probe.

| Check on `0eeef4dcd` | Observations | Differences |
| --- | ---: | ---: |
| Public nodes across 5,600 paths | 56,800 inputs after mount, 44,800 probes, 418,592 event deliveries | 0 |
| Continuing node comparisons | 1,056,136 | 0 |
| Engine and the independent lifetime judge | 62,400 inputs including mounts, 231,172 arrivals after mount, 175,633 departures, 71,350 relocations | 0 |
| Common suffix against the direct load | 38,400 paired outcomes | 0 |
| Expected reports | 7,200 missing targets and 800 discarded inputs | 0 |
| Interrupted list writes | 800 verified stops in 20 batches, followed by retries and later operations | 0 |

I compared the path and ordering of the children, type, strategy, value and output, source and extra keys, inactive entries in order, watched values, active, visible, present, read-only, disabled, required, nullable and misfit flags. Within a path I checked object reuse, earlier snapshots, value event payloads, child and path event bits and absence of later delivery to ended nodes. I checked the source of calculated and injected value events and compared event order, bits, source and value payloads across paths. The internal comparison also covers touches, source attribution, changes to readings and inactive entries, misfit notices, verb results, reports and the lists of beginnings, endings and moves. I mapped lifetime identifiers to addresses across forms. The independent judge checked each ending against its own previous original. Different load snapshots legitimately give different reset data.

On the copy with the repair, I repeated the public and engine comparisons above. Counts and results were identical. I also interrupted the same operation through the public surface on all 800 forms. I chose one call per form across the range before the operation closed. No listener received an event at the interruption. The nodes and readings stayed as they were. The retry and eight later probes matched the uninterrupted tree in readings, events, sources and error codes. The two Vitest files ran separately, each with one worker. See `vitest.initial.log` for the internal stops and `public-stops.log` for the public stops.

### Operations within a row

The original matrix generator supplied the candidates. I excluded prior answers, shortened the first row and sampled across the six container kinds and their states. The model saw actual operations, including a write after movement at the new address. It saw no translation of an object update to a whole-list replacement. Handlers used numbers or the clear marker. The first set includes 963 ordinary inside-row cases, 801 with a gate on the row, 867 where the row above disappeared and 867 with an insertion above. The supplement covers turning into a list or an object. The step's named refusals were outside the target.

| Model table | Served | Different | Refused | Inputs including mounts |
| --- | ---: | ---: | ---: | ---: |
| `matrix.answers.jsonl` | 3,498 | 0 | 0 | 20,616 |
| `other.answers.jsonl` | 264 | 0 | 0 | 1,542 |

I ran `compare.mts` on both files, before and after applying the repair. The independent judge from `review-lifetimes/scripts/check.mts` also found no difference in those 22,158 inputs, running the first set on the original and the supplement on the repaired copy. I ran that judge on another 432 histories in `turns` after applying the repair. All 1,728 inputs agreed. It saw 47,935 arrivals, 41,600 departures and 14,251 relocations after mount. Some whole values with empty array positions emitted development warnings. I compared values and lifetimes in this matrix. I did not use it as a count of warnings.

### Validation during changes to rows

I used the render fixture `src/__tests__/helpers/createRenderValidator.ts` on public nodes. A separate instance evaluated the original authored schema against the emitted value. I compared the complete multiset of issues, including path, schema path, keyword, message and details, with the root verdict. I chose the branch independently by the tag at each row and compared the corresponding multiset with errors and unbound errors on the live nodes. The check preserves multiplicity. The branch rule excludes errors from the other branch on the screen and keeps the enclosing `oneOf` failure.

The 300 distinct schemas vary minimum lengths and list length, fields shared or distinct between branches, inline and referenced rows, and recursive rows. Each has 18 inputs including edits to tags, insertions, removals, immediate address reuse, clear, push, pop and replacement. Each mode checked 5,700 states and 40,250 raw issues. Both modes displayed exactly the expected 24,950 issues, comprising 6,550 `minLength`, 8,750 `required`, 2,000 `minItems` and 7,650 `oneOf` errors. No live error remained attached to a retired node or passed to a newly arrived node. I checked 14,750 departures and 12,725 arrivals per mode.

I delayed 1,800 explicit validations until after an input. Half completed before the next verdict and half after it. None altered the displayed or global errors. A retained detached handle still reads its frozen last errors in 8,450 departures per mode. These snapshots stayed unchanged and were absent from the live store. This follows `captureDetachedFieldNodeReads.ts:35` and `readFieldNodeErrors.ts:28`.

Both validation modes ran before and after applying the repair with identical counts. In a separate check on the repaired copy I delayed 1,500 automatic validations across removals, insertions, changes of tag, clear and replacement. I checked the newer verdict against an independent tree using explicit validation and released the older result. All 1,500 verdicts remained unchanged and the late results produced zero error events. See `validation-results.json`, `validation-resultsauto.json` and `races.json`.

### A thousand inputs

I replayed the same twenty-input cycle fifty times on each of ten distinct forms with shared recursive rows, a tag, conditional fields, defaults, formulas and injection. Every hundred inputs I rebuilt from held data and compared every public reading above. Object branches store their own extra keys. I assembled their child sources as well, including the full array source with inactive and omitted values. Reloading only the emitted value would discard those data. I reversed form order on alternate rounds across five runs per form on the original commit.

Across 50 runs, all 500 reload comparisons and all 50,000 lifetime checks agreed. At inputs 200 and 1,000 the reachable object and edge counts, and lengths and sizes of all enumerated state tables, agreed exactly on every run. The walk skips the compiled graph and template objects, traverses arrays, enumerable properties, maps and sets, and cannot inspect weak collections or closure internals. Process memory lies outside the measurement.

| Measured path | Inputs 101–200, median ms | Inputs 901–1,000, median ms | Median paired ratio |
| --- | ---: | ---: | ---: |
| Engine operation | 15.22 | 15.07 | 0.995 |
| Public call | 19.97 | 19.63 | 0.965 |

These are elapsed times measured separately for each call on the shared machine. The medians show no sustained slowdown. Individual runs fluctuated. The per-form median paired ratios ranged from 0.831 to 1.163 for the engine and 0.866 to 1.238 for the public surface.

I repeated one run per form on the repaired copy. All 100 reloads matched, all 10,000 lifetime checks agreed and the same retained-state measurements stayed flat. The median paired time ratios were 0.774 and 0.719. These measurements compare blocks within a run. They do not isolate the speed of a patch. Raw measurements are in `long.initial.json` and `long-results.json`.

## What I read

The following are the sentences I used to distinguish history that forms part of the contract, translated from the Korean. Paths to the settlement documents start at `src/core/engine/processes/calculate/processes/settle/`.

- `agents-workflow/behavior/DECISIONS.md:10–11` says a formula runs on changed subscriptions or selection and only fills a missing value on appearance. A handler runs on appearance or a change of published value or selection. `wave/DETAIL.md:36` says the formula remembers the selected expression and arguments and the handler remembers its declaration and the field's published value.
- `DECISIONS.md:48` says the value of a newly appearing field is protected from formulas and injection until that input settles. Line 83 says an inactive field keeps its source and reads it on return. Line 89 says a moved row first reads using the declaration previously at its destination.
- `DECISIONS.md:108` says whole-list caller replacement starts the items anew for defaults and protection. `settle/DETAIL.md:109` says nodes remain by position while values, observations and protection restart. `DECISIONS.md:24,127,131` says moving items keep their objects, equal references remain within a lifetime and the original data for reset follow the item.
- `DECISIONS.md:114–115` says a discarded operation counts as a failed operation for diagnostics and the next input starts from the preceding settled form. `settle/DETAIL.md:47,49` says other exceptions roll back before rethrow and operation numbers do not rewind. `collect/DETAIL.md:19` says a discarded input has reports and no changed readings or lifetimes.
- `DECISIONS.md:145` distinguishes normalized AJV issues from what a rendered field hides. `src/core/engine/processes/validate/DETAIL.md:13,219` preserves the complete verdict and hides only proven unselected branch issues.

I read the step 02 README, the prior operations and lifetimes reports and both steps' carried-over and known-defect lists. On a separate validator example the model tool rejected `minItems` as outside its contract. AJV 8 supplied the validation answers. I used no full test group, browser rendering, lint or type check.
