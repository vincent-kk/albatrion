# Albatrion

Yarn workspaces monorepo: `@canard/schema-form` and its UI and validator plugins, the `@winglet/*` utilities, `@lerx/promise-modal`, `@slats/agents-assets-sync`, and the private `@aileron/*` tooling and benchmarks.

Before working on a package, read the `CLAUDE.md` in its directory if it has one; it holds that package's commands, architecture and tests.

## Commands

Use `yarn`, never `npm`.

- One package: `yarn workspace <name> <script>`; the root `package.json` defines shortcuts such as `yarn schemaForm <script>`.
- Every package: `yarn run:all <script>`.
- Before finishing, run `lint`, `typecheck` and the tests of the workspaces you changed: the groups [`TESTPOLICY.md`](TESTPOLICY.md) names for the stage in `@canard/schema-form`, `test --run` in every other package.
- To see what CI would run for a range, run `node scripts/ci/selectAffectedWorkspaces.mjs --tier pr --base <sha> --head <sha> --output <plan.json>`, then `node scripts/ci/runCheckPlan.mjs --plan <plan.json> --dry-run`. Drop `--dry-run` to run the checks. `--tier pre-release` without the commits selects the full plan.
- After changing `packages/aileron/script/build`, run `yarn test:build-scripts`. With the workspace dependencies built, also run `yarn node --test packages/aileron/script/build/__tests__/packedConsumers.integration.mjs`, which no other command runs.
- After changing a `@winglet/*` package's public API or its documentation comments, build the winglet packages and run `yarn workspace @albatrion/documents sync-winglet-docs`; CI fails when the generated site pages are out of date.
- CI raises Vitest's test timeout but not its hook timeout, because Vitest 4.1.12 does not propagate the CLI `hookTimeout` option to projects. A hook timeout in GitHub Actions is the signal to revisit this.

Record releases as the change records section of `DOCUMENTATION.md` describes, and publish as [`scripts/PUBLISHING.md`](scripts/PUBLISHING.md) describes.

## Agent Assets

Rules, skills and commands live in `.claude/rules/`, `.claude/skills/` and `.claude/commands/`.

Precedence: repository instructions (this document, `DOCUMENTATION.md`, `NAMING_CONVENTIONS.md`, per-package `CLAUDE.md`) > repository conventions > `.claude/rules/`.

## Module Contract Principles

Owner principles for every package that has adopted FCA (directories with `INTENT.md`). Per the precedence above, they outrank `.claude/rules/`.

1. **`index.ts` is the contract record.** It records which interface a fractal promised, and it is the strict contract that keeps internal helpers and sub-fractal trees from multiplying complexity outward. Widening it is a contract change; it lists its exports by name, never with a wildcard.
2. **The root is the first image.** The `index.ts` and the flat files at a fractal's root are what a reader sees first, while attention is highest. A fractal root holds its documents, its `index.ts` and at most one implementation file named after the fractal; everything else sits in a role compartment (`components/`, `utils/`, `hooks/`, `types/` and the like) or in a child fractal. Every root file and every index export must have a consumer.
3. **A consumer is product code outside the fractal**: another fractal or another package. Tests, benchmarks and stories are not consumers.
4. **Imports follow lineage.** Upward is open: a fractal may import its ancestors' organ files and root files directly. Downward is closed: a parent reaches a child fractal only through the child's `index.ts`. Sideways is closed: a non-lineage fractal is reached only through its own `index.ts`, like an external package. An organ has no `index.ts`; its files are imported directly, and an organ never imports a child fractal of its owner. A fractal never imports its own or an ancestor's `index.ts`.
5. **Tests verify from inside.** A test lives in the fractal it verifies (its `__tests__/`) and imports that fractal's internal files directly, never through its own `index.ts`. Public-API tests that act as an external consumer sit in the package-level `src/__tests__/` and import the package entry point. The verification-file exemption in `filid_fractal-boundaries` §5 does not lift §3.
6. **An unused root file or export is a defect**, on par with a broken feature. The "leave pre-existing dead code" allowance of `seiri_reuse-first` §3 does not apply to it: remove it or move it below the root.

## Documentation

Read [`DOCUMENTATION.md`](DOCUMENTATION.md) before you write, edit or review a document or a changeset: module documents (`INTENT.md`, `DETAIL.md`), agent guidance (`CLAUDE.md`, `AGENTS.md`, `.claude/`), packaged agent documents, READMEs and site pages. It decides their content, language and size, and outranks `.claude/rules/`.

## Naming

Read [`NAMING_CONVENTIONS.md`](NAMING_CONVENTIONS.md) before you name, rename or review a member; it decides the part of speech of member names in every package.

## Testing

Read [`TESTPOLICY.md`](TESTPOLICY.md) when you add, move or group a test of `@canard/schema-form`, or choose which tests to run for a change to it; it decides all of these.

## Repository Requirements

- For arrays with fewer than 5,000 elements, prefer direct array operations for one-off work. Avoid constructing a `Set` only to inspect its size or perform a single lookup. Use a `Set` when repeated membership operations reuse the index enough to amortize construction. Verify performance-sensitive choices with measurements.
- Keep build outputs out of source commits: run the designated builds and artifact checks, then commit regenerated runtime bundles and adapters in their own build commit.

## Verification Discipline

These rules bind every change an agent or a contributor makes, whatever the task says; each names the failure it prevents.

1. **A check is never weakened to pass.** An assertion, a pinned value, a counter probe or a comparison fixture changes only for a stated decision, named in the report with its reason. A probe that cannot find the code it instruments fails; it never skips. Prevents a green result that measures nothing.
2. **A judge borrows nothing from what it judges.** A reference implementation or a frozen comparison is written from the specification and imports no code under test. Prevents a comparison that cannot see a defect in the code it reuses.
3. **A pull request opens after every test group passed; a commit needs the tests of what it changes.** [`TESTPOLICY.md`](TESTPOLICY.md) decides the run at each stage. Passing targeted tests is not evidence for the rest, so a report made before the full run says that the full run is still to come. A failure the full run finds first becomes a failing case of the narrow check, then gets its fix. Prevents value differences that reach a shared branch.
4. **A mechanism applies by what changed, never by what the data contains.** An optimization that is switched off for inputs with some property is a second implementation. It equals the general computation in values, order, reference identity and diagnostics, and its report lists every condition under which it does not apply. Prevents a shortcut that silently covers only the plain cases.
5. **Stop and report instead of narrowing.** When a change passes only by narrowing its mechanism, editing an expectation, or touching a file outside the task's stated list, stop, report both values or the file, and continue with what does not depend on the answer. Prevents a quiet change of scope.
6. **Repair at the cause, in a new commit.** One commit per cause, fixed where the invariant is stated; history is never rewritten. Prevents a fix per failing case and lost review context.
7. **Say what was run and what was only read.** A report separates results of a run, readings of the code and estimates, and names what was not checked. A behavior is confirmed by a run before it is written into code, an expectation or a document. Prevents a reading being taken for a result.
