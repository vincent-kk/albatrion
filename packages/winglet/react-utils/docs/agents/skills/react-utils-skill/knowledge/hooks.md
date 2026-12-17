# Hooks — traps and selection rules

Nineteen hooks, grouped by the decision they belong to. Signatures live in `dist/hooks/*.d.ts`; what follows is only the behavior those declarations cannot express.

## The constant family

Four hooks accept "a value or a factory" and disagree about what that means.

| Hook                    | Function argument              | Re-runs?                                  | Reach for it when                                             |
| ----------------------- | ------------------------------ | ----------------------------------------- | ------------------------------------------------------------- |
| `useConstant(x)`        | **stored as-is, never called** | never                                     | the value is already computed, or you want to hold a function |
| `useLazyConstant(fn)`   | called once, on first render   | never — guaranteed                        | re-running the factory would be a correctness bug             |
| `useTruthyConstant(fn)` | called on first render         | **whenever the held value is falsy**      | an expensive computation whose result is always truthy        |
| `useMemorize(x, deps)`  | **called**                     | when `deps` change (default `[]` — never) | you want `useMemo` with a value-or-factory argument           |

### `useConstant` stores functions; `useMemorize` calls them

The two take the same argument shape and do the opposite thing with it. `useConstant` is `useRef(input).current` — the input is never invoked. `useMemorize` is `useMemo(() => isFunction(input) ? input() : input, deps)` — a function input is invoked.

```tsx
const stored = useConstant(() => compute()); // a function; compute() never runs
const result = useMemorize(() => compute()); // compute()'s return value, computed once
```

The trap is well disguised: `useConstant(() => compute())` type-checks (the constant's type is simply the function type), reads like every lazy-init hook in the ecosystem, and silently stores the function instead of its result. Symptom when it bites: a child receives a function where it expected data, and nothing throws. For a lazily computed constant, `useLazyConstant(factory)` is the hook that calls its argument.

### `useTruthyConstant` re-initializes on falsy

It holds the value in a ref guarded by `if (!ref.current)`, so any render that finds the held value falsy runs the factory again. It cannot hold `null`, `0`, `''`, or `false` — a feature-detection factory returning `null` re-detects on every single render.

### `useLazyConstant` is a guarantee, not a hint

It is `useState(factory)[0]`: the factory runs on the initial render and the result lives in React state, which React never discards. `useMemo` explicitly reserves the right to drop its cache and recompute, so it is a performance hint. When re-running the factory would break correctness — a manager, an observer, a store, an emitter whose identity consumers close over — this is the only one of the four that promises it will not happen. It also runs exactly once for a falsy result, unlike `useTruthyConstant`.

In StrictMode (development) React double-renders and may invoke the factory twice, committing only one result. Keep factories free of external side effects; allocate real resources lazily inside the produced instance.

## Identity stabilizers

`useReference`, `useHandle`, `useSnapshot`, `useRestProperties`, and `useSnapshotReference` all exist to stop a reference from changing.

| Problem                                                               | Hook                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Value read inside a timer, interval, or long-lived effect is stale    | `useReference(value)` → a ref updated every render                 |
| Callback identity must never change, but must call the latest committed handler | `useHandle(fn)`                                                    |
| Flat object prop defeats `React.memo`                                 | `useRestProperties(props)` — shallow comparison                    |
| Nested object prop defeats `React.memo`                               | `useSnapshot` — deep comparison by default or a custom comparator   |

`useSnapshotReference` exposes the last committed snapshot through `.current` for imperative callbacks. During an update render, `.current` still holds the previous commit. Use `useSnapshot` for values read during render.

Both snapshot hooks capture `omit` and `comparator` together when the first render that actually compares inputs commits. An identical reference skips comparison, and a suspended render leaves the policy unset if no comparison has committed. Later arguments are ignored. Leave a supplied `Set` unchanged and keep any values captured by the comparator stable for the component's lifetime.

A pure comparator passed as the third argument returns `true` to keep the committed reference. It receives the original inputs and the optional omit keys as a `Set`, and decides how to apply those keys. A two-parameter comparator ignores the key set. The default `equals` from `@winglet/common-utils` compares class instances and unreadable built-ins by reference and terminates on cyclic graphs.

**`useReference` writes to its ref during render**, not from an effect, so the current value is readable immediately — including by code that runs before the commit. It tracks the latest attempted render, so a discarded render can change it. Use `useHandle` when a callback must follow the committed UI.

**`useHandle` never throws on a missing handler.** With no handler, the returned function still exists and returns `null` and its optional-handler overload includes `null` in the result type. A missing handler therefore surfaces as an unexpected `null` somewhere downstream instead of an error at the call site.

```tsx
const onSelect = useHandle(props.onSelect); // stable identity for the component's lifetime
<ExpensiveChild onSelect={onSelect} />; // never re-renders because of this prop
```

## Lifecycle hooks

Six thin wrappers over `useEffect` / `useLayoutEffect` with an empty dependency array: `useOnMount`, `useOnMountLayout`, `useOnUnmount`, `useOnUnmountLayout`, plus the conditional pair `useEffectUntil` and `useLayoutEffectUntil`. The `Layout` variants run before paint — they block it, so use them only when the DOM must settle before the browser draws.

**The unmount pair runs the latest committed handler.** `useOnUnmount(fn)` publishes its reference during commit, so a suspended, throwing or abandoned render cannot replace the cleanup. React 18 and 19 publish before layout effects; React 16.14 and 17 use the parent layout effect, so a child layout effect may read the previous commit. No `useReference` is needed:

```tsx
useOnUnmount(() => save(count)); // saves the last committed value
```

**`useEffectUntil` stops permanently.** The effect returns a boolean; the first `true` sets an internal flag and no later dependency change ever runs it again — remounting the component is the only reset. It also does **not support cleanup**: the return value is consumed as the stop signal, so a returned function is never treated as a teardown and never runs. Anything needing cleanup belongs in a plain `useEffect`. `useLayoutEffectUntil` is the same contract before paint.

The dependency argument is optional, and omitting it means no dependency array at all — the effect then retries after **every** render until it succeeds. That is a useful polling shape when the retry is cheap, and an easy accident when it is not.

```tsx
useEffectUntil(() => {
  if (!containerRef.current) return false; // retry on the next dependency change
  initialize(containerRef.current);
  return true; // done — never runs again
}, [deps]);
```

## Timing and environment

**`useDebounce(callback, deps, ms, options)` uses leading and trailing edges by default** — `immediate` defaults to `true`, firing the callback immediately when idle and then running a trailing call if further dependency changes occur within the window. A single isolated call does not run twice. Pass `{ immediate: false }` for the trailing-edge behavior most debounce implementations default to. The options are read into a ref on the first render only, so changing them later has no effect. It returns `{ isIdle, cancel }`.

`useTimeout(callback, ms)` returns `{ isIdle, schedule, cancel }`; `schedule()` clears any pending timer first, making it a reschedule. After unmount `schedule()` is a no-op, and a pending timer is cancelled on unmount.

**`useWindowSize()` returns `{ width: 0, height: 0 }` on the first render** — the listener and the first measurement both happen in an effect. Every server render sees `{ 0, 0 }`, so branching on it directly produces hydration mismatches; gate on mount, or accept one corrective render.

`useVersion(callback?)` returns `[version, update]`, where `update` has a permanent identity and increments the counter after invoking the latest committed `callback`. Feed `version` to a child's `key` to force a remount, or to a dependency array to invalidate.
