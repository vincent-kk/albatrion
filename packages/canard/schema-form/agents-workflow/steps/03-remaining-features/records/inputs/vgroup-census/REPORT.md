# Virtual-group census

Unit project, `src` filter, behavior group, PR profile; counts are distinct (file, full test name) pairs across mounted roots. A test is changed if any group declares a target control or is required; otherwise it is untouched. Story utility tests are outside the filter.

| Item | Tests | Files |
| --- | ---: | ---: |
| Any virtual group | 340 | 89 |
| `default` | 3 | 2 |
| `derived` | 5 | 4 |
| `injectTo` | 1 | 1 |
| `watch` | 0 | 0 |
| `active` | 23 | 8 |
| `visible` | 1 | 1 |
| `readOnly` | 0 | 0 |
| `disabled` | 0 | 0 |
| `inactiveValue` | 0 | 0 |
| `unsetOnInactive` | 0 | 0 |
| Other control keys (any) | 0 | 0 |
| Group name in `required` | 0 | 0 |
| Untouched | 331 | 85 |
| Would change | 9 | 6 |

Run: 104 files failed; 556 tests failed and 5 were skipped. Of the failed tests, 419 reported missing scratch `copy/out/h2-follow.jsonl`; its parent directory was absent. Counts describe observed mounts only; failed or skipped paths may omit mounts, so this is not a complete repository census.

Files with tests that would change (paths relative to the package):
- `src/core/engine/__tests__/changed-set/outcomesAcrossLayouts.test.ts`: 1
- `src/core/engine/__tests__/step-reference/engine-readings/defaultReadiness.test.ts`: 2
- `src/core/engine/__tests__/step-reference/engine-readings/virtualHandlerInput.test.ts`: 1
- `src/core/engine/__tests__/virtualConstituentAddresses.test.ts`: 2
- `src/core/engine/__tests__/virtualSurface.round-five.test.ts`: 2
- `src/core/engine/settle/__tests__/settle.derive-write-boundaries.test.ts`: 1

Document passages (paths relative to the verify monorepo):
- `packages/canard/schema-form/docs/agents/skills/schema-form-skill/knowledge/virtual-schema.md:34` — group `default`, `derived`.
- `packages/canard/schema-form/docs/agents/skills/schema-form-skill/knowledge/virtual-schema.md:38` — requiring group name `period` is not a substitute for requiring stored fields.
- `documents/docs/canard/schema-form/schema-reference.mdx:49,104` — group `default`, `derived` and declaration order.
- `documents/i18n/ko/docusaurus-plugin-content-docs/current/canard/schema-form/schema-reference.mdx:49,104` — group `default`, `derived` and declaration order.

Reproduce: `zsh $EVIDENCE_ROOT/vgroup-census/run-census.sh`. The command overwrites only census outputs; `groups.jsonl` retains per-mounted-root details. See `run.log` and `results.json` for test outcomes.
