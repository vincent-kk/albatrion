# Applying step-wave-engine to schema-form

Use this directory to answer a concrete question about form behavior. The [README](README.md) defines the terms, shows a complete replay and links each rule to Lean. Run Lake here. Run the application's checks in the package workspace. Keep Lean out of the application build and runtime.

Respond to Vincent in formal Korean. Write agent instructions, Lean code and Lean comments in English.

## Choose the reference

- Start with [Wave.StepWave.Engine](Wave/StepWave/Engine.lean) for the contract. Follow its imports to the definition or theorem that governs the behavior.
- Use [Checks.Blueprint.Contract](Checks/Blueprint/Contract/) to supply JSON, host bindings and ordered inputs. Other files under `Checks/` include counterexamples and alternative rules. A matching file name alone does not establish which rule the engine uses.
- For an implementation task, keep the reference model and baseline fixtures intact. Put the fix and its regression test in schema-form. If the request concerns a behavior outside the contract, identify the missing input or rule explicitly.

## Establish the expected behavior

1. Capture the exact schema, initial data, operation order, host behavior and finite limits. Preserve the distinction between a missing key, an explicit deletion, a vacant array slot and `null`.
2. Run the baseline in the README. Expect settled totals of `6`, `12` and `10`. For a different scenario, use a separate case. Match the declaration pointer and the actual data address, especially for repeated references and array rows.
3. Check adapter coverage first. Bind expressions, handlers, destination permissions and any required validator. Record an unsupported command or missing binding as a coverage gap. Do not silently drop a control or replace a callback with an assumed result.
4. Run the bounded Lean case. Inspect the rendered result even when the process exits successfully. Use Lean 4 for reference calculations and tables. Use the application itself to collect the implementation trace.

## Compare one input at a time

| First difference | Check |
| --- | --- |
| The active paths differ at wave 0 | Inspect the typed input, selected declarations, guards, defaults and field ownership. |
| A reading differs | Compare `live`, the table's `field`, `publicField` and the parent reading. Check [output options and extra key coverage](README.md#match-the-adapter-to-the-application) before attributing a missing value to storage. |
| A request differs | Compare the declaration identity and observed inputs with the previous observation. Both controls read the same pre-write snapshot. |
| Requests agree but the next row differs | Check routing, write order, protection, the next layout and values supplied on entry. |
| The implementation stops earlier | Check the layout and both observation histories, including paths that just disappeared. Equal displayed values can hide another wave. |

Preserve atomic writes and the order of overlapping requests. An optimization may change storage, traversal or caching if it preserves the contract. When comparing optimized code, include a case that exercises the dependency the optimization skips.

## Report and verify

- Give the first differing input, wave and path. Show expected and actual readings or requests side by side. Include or link the reproducible case, complete Lean output and the application test. Distinguish a scenario result from a theorem and state the theorem's premises.
- Use `lake env lean -M2048 -T200000` for individual cases. Stop a stalled exploratory run after 60 seconds. Report resource failures separately from structural failure and wave exhaustion. Keep both limits finite. A timeout or an exhausted budget leaves mathematical divergence open.
- On either settlement failure, preserve the previous settled form and the error. Failed initialization leaves no form. Verify the next input against that boundary.
- Run the affected package checks. Report any difference from the package's recorded failures. Commit scoped changes without co-authors or session identifiers. Push only on request.
