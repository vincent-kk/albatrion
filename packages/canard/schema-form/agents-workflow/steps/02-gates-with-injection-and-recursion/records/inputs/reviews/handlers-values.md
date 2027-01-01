> 조건과 처리기를 함께 쓰는 폼의 값을 봅니다. 지적 하나는 `e57ee127b`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Block the return of a row to a prefix handler

One cause exceeds one form in 200 in the row movement family. It affects **8 of 400** random forms in that family (4 per 200) and **8 of 3,600** across all nine random families (0.44 per 200). The full random rate alone falls below the threshold. The directed reproductions below are separate from both rates. The same failure occurs without a condition on `9f55b7915`. I found no regression in the 2,000 single-feature comparisons, crash or unbounded run.

## One finding — the previous handler survives a position with no handler

A row that returns to a prefix position skips a write. A field outside the list then keeps the value of the removed row. All paths below start at `packages/canard/schema-form`.

### Smallest reproduction

The following form is `joint-values/prefix/none/roundtrip/scalar` in [prefix.answers.jsonl](prefix.answers.jsonl). For the joint case, add `"controls":{"active":"/l/0 !== undefined"}` to the first prefix entry, as in `joint-values/prefix/field/roundtrip/scalar`. The prefix handler copies its number to an undeclared key. The ordinary item has no handler.

```json
{
  "schema": {
    "type": "object",
    "properties": {
      "l": {
        "type": "array",
        "prefixItems": [{"type":"number"}],
        "items": {"type":"number"}
      }
    }
  },
  "initial": {"l":[1]},
  "inject": {"#/properties/l/prefixItems/0":[{"write":{"/x":{"add":0}}}]},
  "steps": [{"insert":["l",0,2]},{"remove":["l",0]}]
}
```

| Input | Lean output | Candidate output | Observed prefix argument |
| --- | --- | --- | --- |
| Load | `{"l":[1],"x":1}` | `{"l":[1],"x":1}` | 1 |
| Insert 2 at 0 | `{"l":[2,1],"x":2}` | `{"l":[2,1],"x":2}` | 2 |
| Remove 0 | `{"l":[1],"x":1}` | `{"l":[1],"x":2}` | No call |

The gated and ungated cases give these same results on the candidate. The unmodified baseline gives the same wrong final output for the ungated case, also when the number is a child of the row. Of the nine ungated probes, exactly those two fail on both versions. Of the 54 directed probes, 12 fail on the candidate. Each failure needs the trip out and back and a gap in handler selection. Giving the ordinary row its own handler restores the prefix calls 1, 2, 1 in the child control. The single insert and single remove controls pass.

The eight affected random records are `joint-values/row/{2,135,253,265,308,316,320,324}`. In each, input 3 removes the inserted row. Every live field agrees with Lean. Only the undeclared key `/next` differs, including on every subsequent input. For example, in row 2 the engine keeps 8 + 14 = 22 from the removed row. Lean restores 18 + 14 = 32. [Replay with handler calls](replay.json) covers all steps of the eight records and the directed failures.

### Cause and smallest proposed repair, from code inspection

Paths here are relative to `src/core/engine/processes/calculate/processes/settle/` at `c27d2830d`.

1. On insertion, `utils/install/shiftTemplates.ts:48` calls `utils/install/shiftTemplates/carryFields.ts:28–30`. The destination slot inherits the prefix handler's declaration and last value in `injectKey`, even when its template has no handler.
2. `wave/utils/structure/settleFlips.ts:25–31` enqueues rules and treats the carried field as continuing. `utils/queue/enqueueRules.ts:13` queues a handler observation only if the new template has a handler candidate. When it has none, `wave/utils/observe/observeHandlers/observeHandler.ts:32–33` never gets to forget the carried observation.
3. Removal copies that stale pair back. At `observeHandler.ts:36–37` the declaration and number match the pair, so the handler skips the write. The intervening absence of a handler should have ended the observation.

At `utils/queue/enqueueRules.ts:13`, also queue the field when `state.injectKey[state.slot[id]] !== undefined`. The existing no-rule path then calls the journaled `forgetHandler`. This preserves comparison across a move that keeps the same declaration, including a shared reference. The repair is a proposal. I changed only the joint refusal in the candidate and did not run a repair.

## Executed

I extracted one engine at a time from Git into the review directory. The candidate was `c27d2830d` with only line 21 of `src/core/engine/processes/calculate/processes/prepare/utils/compileGraph.ts` removed. The baseline was `9f55b7915` as committed. Both used the checkout's dependencies. The checkout's model driver answered the JSONL inputs with `answers.mjs --file`. The candidate's `node --import tsx tools/model-scenes/compare.mts` compared live fields and output. No form in these tables was refused. The engine copies and archives were removed.

| Table | Distinct forms | Model readings including load | Candidate matches |
| --- | ---: | ---: | ---: |
| [Joint random](random.answers.jsonl) | 3,600 | 19,818 | 3,592 |
| [Aimed](aimed.answers.jsonl) | 8 | 40 | 8 |
| [Prefix isolation](prefix.answers.jsonl) | 54 | 126 | 42 |
| [Single feature](controls.answers.jsonl) | 2,000 | 11,478 | 2,000 |

- [generate.mjs](generate.mjs) uses xorshift32 with seed `0x71b8df55` and rejects repeated schema and handler pairs before naming a form. Each random form has four or five edits after load. There are 1,303 forms with two handler declarations, 1,801 with three and 496 with four. The nine families contain 400 each. They cover chained writes, selected declarations (220 discriminator choices), objects, whole lists, prefix and ordinary rows, shared references and their use sites, type changes, output omission and nested containers. Edits include merge, overwrite, leaf and list replacement, and row movement by insertion and removal. Neither the public list surface nor the Lean command driver exposes a separate move command.
- The standard comparison stops at the first difference. [replay.mts](replay.mts) recorded the handler arguments and compared every reading of the eight failing random forms, including the 13 remaining inputs. The other eight families all matched. The 45-form generator smoke run is excluded from the counts.
- [aimed.mjs](aimed.mjs) exercised self-hiding, hiding a later handler, revealing a handler, two whole writes to a list, a whole object with a hidden value with and without an earlier clear, three waves of appearance, exit and return, and rollback. The cycle discarded inputs 1 and 3. The intervening successful output value 8 survived the second failure, and the next write of 9 succeeded.
- [manual.mts](manual.mts) checked concrete JavaScript callbacks against hand-derived expectations outside the numeric model. All four [traces](manual.log) matched. An object reflected its hidden child returning and leaving, a list reflected changes to trailing omission, a later handler read the starting root and parent despite a pending hide, and changing a declaration at value 7 called handlers 1, 2, 1. A preliminary probe put a handler directly on a conditional wrapper and was rejected with `UNKNOWN_GROUP_KEY`. The valid probe declares the handler on the wrapper's property. The known numeric limitation of `handler-reads-conditional-omit-empty` is outside the random comparison.
- For the baseline I ran the nine ungated prefix forms through its own [comparison](prefix-old.comparison.json) and recorded the same 2,000 single-feature forms on each version with [record.mts](record.mts). [diff.mjs](diff.mjs) and a byte comparison agreed. Per-form object numbers track reuse of node handles, values, output values, sources and child arrays, including repeated reads. I subscribed to the root before mount and to newly visible nodes after each input. Each frame includes values, inactive sources, events with payloads and options, change callbacks, error reports, thrown errors and settlement diagnostics. Error stacks are omitted.

| Single feature | Forms | Frames | Events and changes | Reports | Thrown diagnostics | Changed forms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Conditions | 1,000 | 5,478 | 21,615 | 175 | 0 | 0 |
| Handlers | 1,000 | 6,000 | 43,204 | 1,206 | 938 | 0 |

Both uncompressed traces were 27,910,991 bytes with SHA-256 `6da81d5f348ce540160d890cd4aaaba4b66c92f2e3884f17ae69f2ac2fa8fb58`. The [baseline](old.frames.gz) and [candidate](candidate.frames.gz) traces retain the warning and missing-target details. The cases include intentional writes beyond the end of a list.

## Read only

I reviewed the item 6 order, intersections, decisions and design corrections, the step design, the model adapter, the public list methods, and the engine paths cited above. The explanation of the missed call comes from these sources and the recorded callback traces. No full test group, recursive opening, performance benchmark or production fix was attempted.
