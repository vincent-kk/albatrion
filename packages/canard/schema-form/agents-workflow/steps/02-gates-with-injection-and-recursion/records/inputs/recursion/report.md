> `640c2a403`부터 `b24516d11`까지의 결과입니다. 끝에 적은 `CHANGES-FOR-CONSUMERS.md`의 문장은 `55272d7ee`에서, 조각이 많은 정의의 컴파일 시간은 `b4b6d94c5`부터 `80c2a8b0e`까지에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Item 7 of step 02: conditions together with recursion

Branch `1.0.0/step-02-recursion`, from `640c2a403` to `b24516d11`. "Run" is what a program printed, "read" is what I took from the code or a document.

## Commits

| Commit | What it does |
| --- | --- |
| `bc0d66025` | Makes the rows of a declaration in a template again (taken over). |
| `2bdbd9d0c` | A written value opens the closed property first. |
| `5e8771308` | One declaration stands for several ways; a second one keeps what the first way and the number of ways decide. |
| `6b7cb1f66` | The report of a loop names the conditions that go round. |
| `21e32e6dd` | No field of a row chooses by the condition of its list. |
| `8bbfd7ecb` | Only the builder reads the blueprint behind the input of the calculator. |
| `8663cf109` | Merge of the joint tip `75b26d1f1`. |
| `3346d9c82` | Settings of one reference are ordered among the declarations that give one. |
| `333f1f9f5` | The conditions of a row wait for its list. |
| `37b31ffd6`, `dc3a8f94e`, `4b669288b`, `0e59230f4` | Findings 37, 16, 38 and 8 of the structure review. |
| `b35989e1f` | Documents and totals. |
| `396e66941` | No rule of presentation runs for a field that is not there. |
| `b24516d11` | A flag that throws at the load does not stop the form. |

## Run

| Set | On | Result |
| --- | --- | --- |
| Table of answers, 39,983 forms | code of `333f1f9f5` | 37,081 compared with before: none worse. The 2,902 new ones: no wrong value, 44 refused. |
| Random forms, 2,859 | same | all equal to the model |
| Review of operations, 11,538 | same | none worse, 1,218 better than the start, 223 differ as before, 42 refused |
| Answered forms of the reviews, 1,641 | same | 1,613 equal, 28 refused as `array` |
| 3,163 forms in every channel | flags of `396e66941` against `333f1f9f5` | equal |
| Two eighths of the table | same | same verdicts |
| Counted scenarios, 36 that open | same | equal calls before and after |
| Narrow tests | `333f1f9f5` | 1,338 passed, 54 failed, all 54 in `failing-tests.tsv`; operations 484 passed |
| Tests that name a flag, and the operations | `396e66941` | 1,213 passed, 57 failed, all in the list |
| Tests that name a failing expression or a flag, rendered ones included | `b24516d11` | 1,502 passed, 56 failed in the list; 3 changed by decision, which pass now |

The coordinator asked the model about 648 orders of four pieces on `0e59230f4`: all equal (their run, not mine).

## Not run

- The groups: the whole workload group, scaling, stops at every call, 1,000 repetitions, growth, the packages and the production project as a whole. The coordinator runs them on the joint tip.
- The whole table after `333f1f9f5`; two eighths after the flags.
- The 24 orders of the reviewed form are not in `boundary-answers.jsonl` from me: the permission check of my session refused the call. The coordinator adds the 648.

## Costs (run, calls at 64 and 256 rows)

| Scenario | Before recursion was opened (`7e0b725d0`) | Now |
| --- | ---: | ---: |
| Show a list of rows with two conditions | 57,511 / 228,218 | 48,811 / 193,009 |
| Hide it | 26,425 / 104,011 | 16,370 / 63,800 |
| Show a plain list (`arr-show-m1-s0`) | 25,762 / 100,851 (recorded) | 23,113 / 90,319 |

- One row more where 16 pieces bring one definition: 13,854 calls by the reference alone, 78,253 with a `title` beside each reference. Such declarations are not merged, because the order of their settings is another one.
- Rows with two flags: showing 256 costs 174,044 (171,740 before `396e66941`), hiding 55,096 (63,032).
- Compiling many pieces grows faster than their number: 4.3 s at 16 equal pieces on a busy machine; two definitions in turn did not end within 45 s at 16. In `CARRIED-OVER.md` of step 05, because that step has no `KNOWN-DEFECTS.md`.

## Differences and which side is right

- **Nested fields listed as changed (19 forms).** They are not listed when the same declaration goes on by another way. `settle/DETAIL.md` decides it: only lifetimes that really changed are listed.
- **Reports of a loop (22 forms).** 20 are now as on `7e0b725d0`. `switch-row-plain` and `switch-second-self` also name conditions inside rows (`/rows/0/x`), because the condition of a hidden row has no decision.
- **`recursive-kinds/rec/flip/three`.** The model has 2 for the inner `s`, and so has this branch; the step branch had 1.
- **A standing type conflict** is told once with references and again with the pieces written out, when only the way of a declaration changes. No document decides it: open question in `CARRIED-OVER.md` of step 03.
- **3 of 600 plain forms** (twin/244, 520, 544) differ only in the order of the keywords inside the `jsonSchema` of a field. 19 or 20 list a fragment once instead of twice; the changeset says so.
- **twin/479 and twin/528** keep other hidden values below a recursion than written out. That belongs to item 8.
- **`MULTIPLE_GATED_BRANCHES_ACTIVE`** goes by where a condition is written, so spellings differ in this warning. The step branch does the same.
- **Pairs whose order only the merge with item 8 brings** have no line in the lists, as decided.

## Decisions about tests

- A pinned total changes only with the number of forms that open, while every comparison passes: `arraySource` 4,602 to 4,802 forms and 36,874 to 48,200 comparisons; formulas that write 835 to 924 forms and 624 to 797 writes.
- `listRepeatedDefinitions.ts` states `required` again.
- `rebuiltForm/utils/listReaderDifferences.ts` knows the new outside read of an answer and resolves it on its own.
- Three tests in `operationDiagnostics.test.ts` no longer expect the mount to throw for a failing `visible` (decision about flags).
- Finding A of the first review is recorded in the table test (`DECIDED`).

## Left open, in the lists

- Step 03: repeated errors where two branches name one definition; 511 levels that end in a `null` load, but do not open again; when a standing type conflict is told again.
- Step 04: `keepDefinitions.ts` takes over a node of the blueprint that no list of children holds. Only a check is weaker.
- After a load in which only a flag threw, the diagnostics of the form are `degraded` with cause `expression`. The coordinator confirmed it: the form did have a failure.
- Production without `onError` is silent about such a flag at the load. The next input runs the expression again and throws.
- No listed test is refused as `ref` any more. `recursive-tuple-and-rest` is not in the `KNOWN-DEFECTS.md` of this branch.
- Read, not decided: `CHANGES-FOR-CONSUMERS.md` says in "조건과 선언" that the active state of host, target and parent does not keep a condition from being evaluated. `settle/DETAIL.md` says that a condition has no decision while its field or an object above is off. The code follows the second.
