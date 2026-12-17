# Follow-up for item A1: split the sentinel doc comments

The independent review (section `## 독립 검토 (Cursor)` of `agents-workflow/steps/00-floor/records/A1-CAUSE.md`, finding 3) accepted the restored proof. Findings 1 and 2 are limits inherited from the original and stay as they are: do not change any pattern or logic.

## The only change

In `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts`, give `CONTEXT_READ`, `PATH_READ` and `PATH_READ_PATTERN` one documentation comment each, stating their current role (no history, no mention of `replaceAll`):

```typescript
/** Sentinel written for an extracted `@` until its static member chain is removed. */
const CONTEXT_READ = '\u0000';

/** Sentinel written for every extracted path other than `@`. */
const PATH_READ = '\u0001';

/** Global matcher for every PATH_READ sentinel still in the stripped expression. */
const PATH_READ_PATTERN = new RegExp(PATH_READ, 'g');
```

Then run `yarn workspace @canard/schema-form lint` and `yarn workspace @canard/schema-form test --run src/core/engine/blueprint/compileBlueprintExpressions/__tests__/hasCompleteExpressionReads.test.ts`. Do not commit. Add one line to the "수리 내역" section of `A1-CAUSE.md` saying the three sentinels now carry their own comments. Report with `worker_done`.

Same command constraints as before: `git`, `yarn` alone in their shell call, no pipes, no `cd`, no `VAR=x` prefix, no heredoc.
