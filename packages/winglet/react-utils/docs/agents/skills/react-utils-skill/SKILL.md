---
name: react-utils-skill
description: '@winglet/react-utils expert — 19 React hooks (useConstant / useLazyConstant / useTruthyConstant / useMemorize, useHandle, useReference, useSnapshot, useEffectUntil, useDebounce, useWindowSize), the context-based Portal system, error-boundary and uploader HOCs, and React runtime type-check / render utilities.'
---

# @winglet/react-utils — identity-stability primitives for React

Applies when choosing between this package's hooks, wiring its Portal system, or explaining why one of its utilities silently returned the wrong thing. What follows is only what the type declarations cannot show — including several behaviors that contradict the package's own JSDoc examples.

## Mental Model

**Almost every hook here exists to freeze a reference, not to compute a value.** `useMemo` promises "probably still cached"; the constant hooks here promise "never recomputed". Choose by what breaks when the value is recreated: wasted work → plain memoization is enough; a dropped subscription, a lost store, a remounted subtree → you need the guarantee.

**The constant family splits on two questions the names do not answer:**

| Hook                    | A function argument is…        | Can it run again?                         |
| ----------------------- | ------------------------------ | ----------------------------------------- |
| `useConstant(x)`        | **stored as-is, never called** | no                                        |
| `useLazyConstant(fn)`   | called once, on first render   | no — guaranteed, not a hint               |
| `useTruthyConstant(fn)` | called on first render         | **yes — on any render where it is falsy** |
| `useMemorize(x, deps)`  | **called**                     | yes, when `deps` change                   |

`useConstant` and `useMemorize` accept the same argument shape and do the opposite thing with it. Confusing that pair is the most common defect in this package's usage.

**Portal follows its source React ancestry.** Portal renders a native React portal from its source position into `Portal.Anchor`. Context reads and click bubbling follow the source React ancestors, through `Portal.with` and beyond. A provider wrapping only the source is visible inside its content. To isolate clicks, stop propagation in the portal content; to share provider values throughout the scope, place the provider above `Portal.with`. Activity hide/show preserves subtree state. Before an anchor attaches, including server rendering and the first hydration render, content is absent; attaching or replacing the anchor updates the destination.

## Decision Guide

| Need                                                                                       | Use                                                                                    |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Value whose recreation would be a correctness bug (store, manager, emitter, context value) | `useLazyConstant(() => create())`                                                      |
| Pre-computed immutable value, or a function you want held, not run                         | `useConstant(value)`                                                                   |
| Expensive lazy computation whose result is always truthy                                   | `useTruthyConstant(() => heavy())`                                                     |
| Recompute when dependencies change                                                         | `useMemorize(fn, deps)`                                                                |
| Always-current value inside a timer, interval, or long-lived effect                        | `useReference(value)`                                                                  |
| Callback with permanent identity that still reads latest state                             | `useHandle(fn)`                                                                        |
| Flat object prop defeating `React.memo`                                                    | `useRestProperties(props)` — shallow                                                   |
| Nested object prop defeating `React.memo`                                                  | `useSnapshot` with default deep equality or a [custom comparator](knowledge/hooks.md#identity-stabilizers) |
| A callback reading an object snapshot after commit                                         | `useSnapshotReference`                                                                |
| Effect that must stop permanently once it succeeds                                         | `useEffectUntil(fn, deps)` (`useLayoutEffectUntil` before paint)                       |
| Force a re-render or remount a child through `key`                                         | `useVersion()`                                                                         |
| Render outside `overflow: hidden` or a stacking context                                    | `Portal.with(Component)` + `<Portal.Anchor />`                                         |
| Crash isolation for a subtree                                                              | `withErrorBoundary` — `withErrorBoundaryForwardRef` when the component is `forwardRef` |
| Turn any clickable element into a file picker                                              | `withUploader(Component)`                                                              |
| Render a prop that may be a component, a ready element, or absent                          | `renderComponent(x, props)` — but strings and numbers become `null`                    |
| Identify what a value is at runtime                                                        | `filter` guards — read their blind spots before trusting one                           |
| Keep only the components in a mixed registry                                               | `remainOnlyReactComponent(dict)` — inherits both guard defects                         |

## Invariants & Gotchas

- **`useConstant(() => heavy())` never calls the function** — it stores the function, as it stores any value it is given. Symptom: consumers receive a function where they expected data. Use `useLazyConstant` (calls the initializer once) or `useTruthyConstant` to actually run a factory.
- **`useMemorize(() => x)` does call it**, being the mirror image of the rule above. Same argument shape, opposite semantics.
- **`useTruthyConstant` re-runs its factory on every render where the held value is falsy.** Unusable when `null`, `0`, `''`, or `false` is a legitimate result — that is what `useLazyConstant` is for.
- **`useHandle(undefined)` still returns a callable**, which returns `null`; when the handler may be `undefined`, the return type is `R | null`. It never throws, so a missing handler surfaces as a downstream `null`, not as an error at the call site.
- **`useOnUnmount(fn)` runs the handler from the latest committed render, not the one from mount.** State read inside it is the last committed state, so wrapping values in `useReference` first is unnecessary; a handler from a render that never commits is never used. The same applies to `useOnUnmountLayout`.
- **`isReactComponent` accepts `forwardRef` and `lazy` as well as functions, classes, and `memo`.** `remainOnlyReactComponent` preserves those component types. Ordinary helper functions also pass the function predicate; validate mixed registries downstream.
- **`@winglet/react-utils/portal` exports exactly one value: `Portal`.** `PortalContextProvider` and `withPortal` are not public values, so `Portal.with(Component)` is the only supported setup — any answer importing the provider directly does not compile. Setup and `<Portal.Anchor />` placement are always answered together; neither works alone.
- **With several anchors in one provider scope, the LAST one to mount wins** — every anchor writes its node into the same provider state, so each mount overwrites the previous. One anchor per scope is the only predictable arrangement.
- **A `style` prop on `Portal.Anchor` replaces `display: contents` outright** rather than merging with it, silently turning the anchor into a layout-participating block.
- **`useDebounce` defaults to `immediate: true`** — it uses leading and trailing edges for a burst, and its options are frozen at first render.
- **`useWindowSize()` returns `{ width: 0, height: 0 }` on the first render**, including every server render. Branch on it and the SSR and client markup diverge.
- **Pick the error-boundary HOC by `forwardRef` usage**, not by preference: `withErrorBoundaryForwardRef` exists because `withErrorBoundary` drops the ref contract.

## Knowledge Router

| Topic                                                                                     | File                                    |
| ----------------------------------------------------------------------------------------- | --------------------------------------- |
| Hook traps and selection rules — constant family, identity stabilizers, lifecycle, timing | `knowledge/hooks.md`                    |
| Portal architecture, anchor constraints, setup pattern                                    | `knowledge/portal-system.md`            |
| HOC selection, error-boundary gaps, `withUploader`, type guards, `renderComponent`        | `knowledge/components-and-utilities.md` |

## API Truth

Signatures, option names, and defaults come from `node_modules/@winglet/react-utils/dist/**/*.d.ts` and the README — read them rather than guessing. Prefer the scoped sub-path over the barrel when an answer targets one area:

```typescript
import { useHandle } from '@winglet/react-utils/hook';      // 19 hooks
import { Portal } from '@winglet/react-utils/portal';       // Portal, incl. Portal.with / Portal.Anchor — nothing else
import { withErrorBoundary } from '@winglet/react-utils/hoc'; // + withErrorBoundaryForwardRef, withUploader
import { isReactComponent } from '@winglet/react-utils/filter'; // + isReactElement, isFunctionComponent, isClassComponent, isMemoComponent
import { remainOnlyReactComponent } from '@winglet/react-utils/object';
import { renderComponent } from '@winglet/react-utils/render';
import { useHandle } from '@winglet/react-utils';           // barrel — everything above
```

Peer dependencies: React and React DOM `>=16.14 <20`. Ships ESM (`.mjs`) and CJS (`.cjs`) with declarations. The ESM build imports `react/jsx-runtime`, which React 18 and later export. With React 16.14 or 17, use the CommonJS build or a bundler alias for `react/jsx-runtime`; strict ESM resolution is unsupported for those versions.
