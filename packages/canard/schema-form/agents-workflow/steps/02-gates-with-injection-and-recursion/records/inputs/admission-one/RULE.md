# Admission predicate and first name
Paths here are relative to the original BR8 `settle/propagation/`. M refers to the published MODEL.md in the verify workspace. This describes an implementation cut, with BR8's refusal wording held fixed.

## Capabilities

Let V be the finite bound occurrences (address, owner/holder and declaration identity, row, strategy), D the contributions and E the typed layout, prerequisites, arguments, recursive back edges, reactions and installer/projection edges. Scan each authored identity and cut back edges first. A position is distinct from a property of the same spelling (M82,84–86). A selected facet binds its actual host, decision and read mode, without evaluating the form (M110–116,154–172). A formula's supplier graph is ordered by the condensation of the bound influence relation, where available (M212–224).

`entities = V ∪ D ∪ E ∪ { compatibility hyperedges }`
`admit(form) = wellBound(form) ∧ ∀ x∈entities: Need(x) ⊆ Cap(engine, x)`

| Entity | Need and current capability | Original code |
|---|---|---|
| Layout | Fixed scalar, named object, list with item template, tuple with declared tail and supported candidates. Nullable and mixed object/array have a distinct tagged source/placement rule on fixed/recursive layouts. Scalar or cross-kind mixtures, virtual requirements and unsupported topology retain exact named limits. Virtual named member footprints can bind on I. Prefix-only raw extras, terminal votes and otherwise unsupported choices retain their refusals. M82,84–86,110–112,140,174–191. | `compileField.ts:42–71`, `readKindBits.ts:12–20`, `compileTemplates.ts:19–35`, `compileChildren.ts:20–40`, `compileVirtualField.ts:16–20`. |
| Contribution | Fixed role, host, selected facets/kinds, guard read scope, compatible defaults/derived/flags, and literal departure policy. G covers direct active ancestors and selected conditions with resolvable host and complete inputs within its supported selection forms. Selection still rejects handler/virtual/nullable-mixed routes requiring support it lacks. Watches, function exits, resetInteraction, mixed defaults/formulas, and unsupported projection options retain names. M67–80,110–116,154–172,197–208,243–255,356. | `readContributionFeature.ts:16–34`, `readContributionOptions.ts:10–20`, `readUnsupportedGate.ts:12–25`, `collectSelectionRows.ts:10–29`, `bindUnitRules.ts:13–30`, `bindSelectionRules.ts:6–18`, `bindValueRules.ts:14–49`. |
| Supplier | Existing declared output/raw/context/relative reads, explicit position binding with legal owner, unique leaf and reachable chain, and rankable influences. Recursive relative reads use a concrete actual holder. M82,154–172,212–224. | `resolveRead.ts:25–50`, `resolvePosition.ts:23–49`, `readPositionGateRefusal.ts:11–15`, `finalize.ts:36–80`, `classifyRankingRefusal.ts:9–10`. |
| Reference / reaction | Holder/referent fold and finite back edges via item templates or property shells, supported layout authority, lineage and budget. A selected fixed handler is indexed by authored rank and known target layout. A handler-return path is validated later against the firing snapshot. M82,264–283,285–316,387–397. | `isReferenceEdge.ts:12–20`, `compileItemTemplate.ts:9–23`, `compilePropertyRegion.ts:8–19`, `bindInjectionDeclarations.ts:17–43`, `hasUnsupportedReferenceRules.ts:9–11`. |
| Compatibility | P success outranks every later option. Gates plus injection or recursive references retain the existing outward name on ordinary failure. I-only requires an attached fixed handler even for a nullable/mixed/virtual/trim request. G requires an actual gate and excludes the current loop classes. These are current coverage constraints (NONE). | `compileFormInput.ts:15–39`, `compileRoot.ts:56–66`. |

## First name as a reduction over one ledger

A single bind can retain rejection facts as (stage, ordinal, local rule, applicability mask, name). Record active earlier compatibility checks without pruning later capability discovery. `F_s = first_{legacyVisitKey(s)}(violations applicable to s)`, with `∅` for no violation. P=(0,0,absent), G=(1,0,absent), I=(0,1,absent), IR=(0,1,present). A set can be present and empty. P/G/I/IR are compatibility masks for name selection; the result has one executable graph. The other four switches in the experimental matrix are probe-only.

Within each mask, `compileRoot.ts:35–66` orders root preorder (with local facet order), then the pending template/region worklist FIFO (prefixes before tail), then units outer-to-inner with fixed field rules first and selection plans in insertion order, then finalization/ranking, then G no-gate/loop, I handler/layout, R unsupported authority. Return on the first phase refusal. `classifyRankingRefusal.ts:9–10` keeps the `position-…` token and collapses other unsupported ranking failures to `loop`. Field order is selection dispatch, virtual bypass, reference shape test, contribution-local guards, kinds/conflict, gated-field compatibility, children (`compileField.ts:42–71`). Contribution priority is gate, addressed host, selection/overlay/fragment/context/admission-only, forbidding, terminal, injection, then the ordered options (`readContributionFeature.ts:16–34`, `readContributionOptions.ts:10–20`). Bind expressions in argument order, then presentation in visible/readOnly/disabled order (`bindExpression.ts:21–24`, `bindFieldRules.ts:29–43`). Exceptions outside classified ranking remain exceptions.

```text
if F_P = ∅: served
else if authoredGate and authoredHandler: controls.injectTo
else if authoredGate and recursiveReference: ref
else if authoredGate:
    if F_G = ∅: first gated-position chain refusal, if any, otherwise served
    else if F_G is position-* or options.terminal or controls.injectTo: F_G
    else: F_P
else:
    candidate = F_P
    if F_P ∈ {controls.injectTo,nullableObject,nullableArray,array,union,virtualGroup,options.omitEmpty,options.omitTrailingEmpty}:
        if F_I = ∅: served
        if F_I ∈ {options.terminal,options.omitEmpty,options.omitTrailingEmpty}: F_I
        candidate = F_I
    if candidate = ref and F_IR = ∅: served
    otherwise: F_P
```

This is the exact BR8 outer selection, including mask precedence over authored order and the separate position-chain check. Rejecting the first failed capability in simple authored order gives different names. To keep every name, the single compiler must derive legacy visit/supplier ordering and presence for ambiguous projections from shared facts. Rank the surviving legal graph once. Whether legacy rank failures for ambiguous rejected projections can always be computed cheaply without a second ranking is open. Every overlapping label needs a witness and a mutation of its precedence.

## Remove and retain

Remove compile retries, the retry set and string-prefix branch as control flow, `ordinary/gated/injections/references/candidate` compiler-result slots, `CompileUnit.directGates/fixedInjections/ungatedReferences`, pass parameter forwarding (including the presence test for `recursiveProperties`) and `Graph.contractGates` at `types/graphAdmission.ts:42`. Retain recursive property identity on its bound back edge instead of as a whole-form admission flag. Keep the same public first-name rules in the refusal ledger. Each dispatch alias and mode-dependent site is identified with its replacement rule in [mode-sites.tsv](mode-sites.tsv). Eliminate the I-only count-as-admission branch as a control dependency and retain its verdict as compatibility until feature scope changes. Keep the selected/ordinary declaration distinction where it represents actual selected facets.

Use previous committed liveness, typed extent, installed value, scope and authored declaration/effect identity for the remaining runtime conditions. The full affected field map is [mode-fields.tsv](mode-fields.tsv). A generic scope/ledger field such as `Form.injections` can remain shared by reaction lineage and recursive demand (M285–316), even when no handler is attached. Turn on raw/source wake, special storage and selected output at the declaration that requires it. Generic Solve values flowing into ordinary acceptance, pointer operations and public delivery are consequences rather than mode controls.

For an absent feature the extra index and invocation counts should be zero: no handler rank/visit/baseline, positional rebind subscriber, selected candidate/guard memo, trim projection scan or recursive ledger from an absent declaration. Inspect `bindFieldRules.ts:35–43`, `bindSelectionPlan.ts:27–42`, `bindWaitingGates.ts:20–34`, `bindInjectionDeclarations.ts:22–41`, `bindSourceRoutes.ts:14–21`, `bindProjectionOptions.ts:14–17` and `bindCoordinates.ts:10–18`. Compile still visits finite authored layout and declarations to discover absence (O(|V|+|D|+|E|) before ranking and additional local work). The union probe adds a complete discovery pass even on ordinary successes where BR8 skipped it (`compileFormInput.ts:16–19` in the base). The load-defaults cell includes construction; the other prepared cells exclude it (`prepareScenario.ts:15–21`).
