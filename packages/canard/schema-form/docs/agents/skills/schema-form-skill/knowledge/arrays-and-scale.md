# Arrays and Scale

`ArrayNode` mutation semantics, the terminal/branch strategy choice, tuples, and the levers for very large forms.

## ArrayNode Mutations

Use `items: { $ref: "#" }` to give each row the root schema. A nested list creates rows only for its actual items.

Obtain a candidate via `formRef.current?.findNode('/items')` and narrow it with `isArrayNode`, or receive the required `node` inside a `FieldInput` and narrow its kind. Methods: `push`, `pop`, `update`, `remove`, `insert`, `clear` (shapes in `dist/*.d.ts`). Behavior the signatures do not show:

- `push(value?)` returns the array **length after the push** (a number, synchronously), not the new item's index. It is never refused: `maxItems` and `items: false` do not stop it, and validation reports the violation.
- `clear()` removes **every** item whatever `minItems` says, like `remove`/`pop`/`setValue([])`. `minItems` is a validation constraint only: the core never fills to it, at construction, on reset or on branch reactivation. To stop users going below the minimum, disable the remove control in the `FieldInput` (the built-in array input always shows it). The built-in array input also draws empty slots up to `minItems` in the UI only; a slot writes its position when the user types into it. On a nullable array that is `null`, `clear()` does nothing (`nullable-branch-nodes.md`).
- `remove(index)` removes one item by index.
- `insert(index, value?)` inserts one item at an integer index in [0, length] and returns the new length; items from `index` on keep their nodes and keys and move back one position, `index === length` is exactly `push`, and a negative, fractional or larger index does nothing and returns the current length. On a host holding a non-array value, `insert(0, x)` behaves like `push(x)` and any other index does nothing.

Array operations require a real array node: narrow a possibly missing lookup with `isArrayNode` before mutation. Visitors, virtualization `Placeholder`, and an `estimateHeight` callback also receive required nodes. Observation hooks accepting absence do not widen these inputs; a node holding JSON null, a `NullNode`, and a nullable schema do not represent a missing reference.

## Array Output Filters (omitTrailingEmpty / omitEmpty)

`options.omitTrailingEmpty: true` (opt-in) trims the **trailing** run of empty items (`null`, `undefined`, `''`, `[]`, `{}`) from the array's outgoing value; `options.omitEmpty` turns an empty string, object or array into `undefined` on the parent path. It is on by default for every field except a direct array item, so an item keeps its `''`, `{}` or `[]`; the position in the data decides, also for a schema shared through `$ref`. A setting applies to the field that states it, not to its children. Filter order: `omitTrailingEmpty → omitEmpty`.

The trim rule is the same for branch and terminal arrays and ignores the item schema: a trailing `null` is trimmed even when the item schema accepts null, so leave the option off where a trailing `null` carries meaning. The check is shallow and reads each item's output: in a terminal array `{ name: '' }` stays, so a terminal input should emit `undefined` or `{}` for an empty row; in a branch array an object item whose fields are all omitted outputs `{}` and is trimmed. An item's own `omitEmpty: false` does not keep an empty value at the tail.

Where the filters apply — and where they never do:

| Surface                                                                   | Value                         |
| ------------------------------------------------------------------------- | ----------------------------- |
| Parent propagation, root validation, `getValue()` / `submit` / `onChange` | filtered (`node.outputValue`) |
| `node.value`, `node.children`, rendered inputs                            | raw — every item node stays   |

Rules of thumb:

- Leading/middle empty items are never removed — indices must stay aligned with error `dataPath`s and validation params. A branch array keeps the position of an item without a value as `undefined`, whatever the item's type, and its length does not change. `JSON.stringify` writes that position as `null`.
- In a branch array, an empty non-nullable scalar item reads `undefined`. If it holds `null`, it has no misfit. The output keeps `undefined` at that position and validation can report a type error there if it survives trimming.
- When a non-nullable scalar item has an applicable default, `push(null)`, `insert(index, null)`, a new `null` position in a whole-array write, and a loaded or reset `null` all take the default. An item cleared while active remains empty while it stays active. It can take the default again on re-entry after a gate closes or when the saved output is loaded. See [appearance defaults](value-acceptance.md#fill-on-appearance) for the corresponding object-property rule.
- `prefixItems` chooses the schema of a position; it creates none. A declared position has a field, and its `default` applies, only while the array has an item there, so `[]` stays empty and `push()` fills the first position. A position left without a schema (`prefixItems: [, { type: 'string' }]`) has no field, its value stays as written, and the other schemas keep their positions.
- `push()` and `insert(index)` without a value give the item its own and its children's defaults first. If it still has no value, it starts as `{}` or `[]` only when its declared type is exactly `object` or exactly `array`; any other item stays empty. A row that was cleared stays empty when it moves.
- If an inactive array position publishes `undefined`, writing back the same array output leaves that position's retained value available for re-entry.
- To keep a placeholder at the tail, leave `omitTrailingEmpty` off for that array, or emit a value that is not empty (`false`, `0`, `{ placeholder: true }`); in a branch array, a row field with `omitEmpty: false` keeps the row as `{ name: '' }`.
- Primary use case: let users add rows and leave the trailing ones empty without polluting the submitted/validated value. Validation sees the trimmed value, so trailing empty items do not count toward `minItems`.
- In a custom array `FieldInput`, derive row count from `node.children` (or `ChildFields`), never from `value.length` — the emitted value is shorter than the rendered rows by design.
- Reset loads the original data through the [appearance default rules](value-acceptance.md#fill-on-appearance). `minItems` creates no data entries. A plain `setValue(undefined)` clears the items.
- Saved output cannot restore values or positions the filters omitted. A filtered empty string or an empty item position that remains in the saved output can fill on load if it has a default.
- `inject` handlers receive the **filtered** value (`node.outputValue`), so mirror targets hold the trimmed copy, not the rendered rows.

## Terminal vs Branch Strategy

Add a gated declaration with `options.terminal: true` to switch a container from its child fields to one whole-value input. A selected `options.terminal: false` declaration keeps the field a branch even when another selected declaration says true. A selected inline `presentation.FieldInput` votes terminal when that declaration leaves the option unspecified. An empty vote gives a branch.

```typescript
const strategySchema = {
  type: 'object',
  properties: {
    oneInput: { type: 'boolean' },
    details: {
      type: 'object',
      properties: { quantity: { type: 'number' } },
    },
  },
  allOf: [
    {
      controls: { active: './oneInput' },
      properties: { details: { options: { terminal: true } } },
    },
  ],
} satisfies JSONSchema;
```

Starting with `oneInput: false`, the quantity has its own field. Writing `true` to `/oneInput` keeps the details handle. Read its current `strategy` after the write before looking up the quantity field.

Closing takes the children's accepted values before output omission. An omitted empty string can therefore appear inside the whole-value input, and unread array positions stay `undefined` and keep their indices. Opening supplies the terminal's accepted local value to the appearing children. Accepted portions are protected, while missing or rejected portions can take the children's defaults. A continuously live container keeps its handle and gets a new input when its delivered strategy changes.

A terminal array reads the whole value according to the array field's selected types. It has no item fields, so item schemas can affect validation but do not govern per-item acceptance. A branch array reads each item separately and passes the composed `value` to its input. A multi-select or checkbox group selected through an input definition can render that branch as one widget. An unread scalar item is an empty position in the composed value and publishes `undefined` when the position survives output trimming.

```typescript
{ type: 'array', items: { type: 'string' }, options: { terminal: true } }
// one input owns the whole array — no per-item node tree or per-item state
```

## Tuples

In a recursive array, `prefixItems` and `items` can reference the same definition. Declare the rest on each array that accepts it. A nested array can have a different prefix length from its parent.

In a recursive object, a child formula such as `../aux + 1` reads the key on that occurrence of the object even when the schema omits `aux`.

```typescript
{
  type: 'array',
  prefixItems: [
    { type: 'number', title: 'X' },
    { type: 'number', title: 'Y' },
  ],
  items: false,   // closes the tuple; omit or set a schema to allow a rest type
}
// finite literal prefixItems infer a tuple with optional positions
```

## Bulk Mutation

Each `push()` delivers its own events, so a loop of N pushes notifies subscribers N times. Write the whole array once with `setValue`, which notifies each affected node once as long as no listener writes again (a listener's write starts another delivery). Grouping array methods in `node.batch(fn)` merges their notifications but does not reduce their cost: each method still settles immediately, and without observers the batch bookkeeping can cost more than separate calls:

```typescript
// ❌ notifies 100 times
for (let index = 0; index < 100; index++) arrayNode.push(createItem(index));

// ✅ notifies once per affected node
formRef.current
  ?.findNode('/items')
  ?.setValue(Array.from({ length: 100 }, (_, index) => createItem(index)));
```

A parent `Overwrite`, functional updater or `SetValueOption.Merge` preserves retained sources for children already inactive under `controls.active` or an unselected `oneOf` arm. The updater receives the current value without those children or live siblings whose sources fail acceptance. Spreading that value keeps any undeclared keys it contains. A whole write that omits a live sibling clears its unread source, and a whole write that omits an undeclared key removes it. A merge preserves both when the patch omits them.

Every value write, array edit, and reset inside a batch settles at its call. Reads of values and children see the last completed call, and automatic defaults and injections run for each call. Nested batches share the outermost delivery boundary. At that boundary, subscriptions, onChange, and automatic validation use the first and last published readings. Completed calls remain applied when a callback throws.

Compute the number of removals from the committed shape before entering the batch, then use a bounded loop:

```typescript
const removeCount = Math.max(0, arrayNode.children!.length - 1);
arrayNode.batch(() => {
  for (let remaining = removeCount; remaining > 0; remaining--) arrayNode.pop();
});
```

This example requires a branch array with item children. Alternatively, read the array before the batch, compute the final array, and call `setValue(finalArray)` once. For a terminal array, compute from its array value rather than `children`, which is null.

## Settings of a Row Before It Exists

`node.jsonSchema.items` of a list tells what holds for every new row: all declarations of the row merged as the row itself merges them, a `$ref` resolved, and pieces chosen by conditions that read only outside the row. It includes the fields of an object row under `properties`; a field whose `active` reads the row has no entry. `prefixItems` tells the same for each place of a tuple, and shows the row itself at a place that has one. The list receives `FieldNodeEventType.UpdateJsonSchema` when `items` or a place without a row changes. At a place that has a row the change is an event of the row alone; what the list says of that place shows, with an event of the list if it changed, when the row leaves.

A piece that depends on the row's own value (`if`/`then`/`else`, a discriminator branch, `active: './kind === 1'`) is left out of the merged settings and stays visible only as it is written in `allOf`, `if` or `oneOf`. An address of the place the next row takes reads that row as well: `../0/v` or `/list/0/v` in an empty list. The `active` of the row itself hides nothing here, because `items` tells what a row has when it is there. Read the settings of a row that exists from the row: `node.find('./0')?.jsonSchema`. A definition that contains itself is resolved for the row and its fields, and shown as it is written, with its `$ref`, where it comes back in them.

## Rendering Items in a Custom Input

A custom array `FieldInput` renders children through `ChildFields` — omitting it makes items disappear:

```tsx
const ArrayInput: FC<FieldInputProps<any[]>> = ({ node, ChildFields }) => (
  <div>
    <button onClick={() => (node as ArrayNode).push()}>Add</button>
    {ChildFields.map((Child, index) => (
      <div key={index}>
        <Child />
        <button onClick={() => (node as ArrayNode).remove(index)}>Remove</button>
      </div>
    ))}
  </div>
);
```

Register this input through `fieldInputMap` or a field input definition. For inline `presentation.FieldInput`, pair the component with `options.terminal: false` when it needs to render item fields.

## Render-Level Virtualization (built-in)

For forms with hundreds of fields the dominant cost is the initial React mount — the node tree itself is cheap. The `virtualization` prop on `<Form>` defers mounting of off-screen fields as lightweight placeholders; they mount when approaching the viewport, during idle time, or on focus/select.

```tsx
<Form jsonSchema={largeSchema} virtualization />
// or with options:
<Form
  jsonSchema={largeSchema}
  virtualization={{
    threshold: 30,       // gate a branch only when it has >= 30 children
    eagerCount: 20,      // mount the leading 20 fields immediately
    rootMargin: '100%',  // IntersectionObserver margin — px or % only
    backfill: VirtualizationBackfill.Idle,  // or .None: reveal only on scroll/commands
    estimateHeight: 40,  // placeholder height px, or (node) => number
    Placeholder: FieldSkeleton,             // optional visual fill
  }}
/>
```

Contract — each point matters:

- **The node tree is always fully built.** `getValue()`, `setValue()`, validation, and submit behave identically whether a field is mounted or deferred.
- **Defer-once**: a mounted field never returns to a placeholder.
- **Exact focus**: `FormHandle.focus(path)` and native invalid-submit focus open the target's render path through nested placeholders and virtual groups, then focus the target input in that reveal commit. An already mounted focusable input receives the ordinary request without opening another ancestor position; mounted duplicates keep ordinary last-position focus. A duplicate placeholder for the target itself can still reveal through its own request subscription.
- **Pending focus**: a newer request, reset, confirmed unmount, or disappearing gate cancels the pending reservation. Focus moving to another element or leaving the focused element after the request, including a blur to the page body, moving away and back, or a child's autofocus, suppresses its focus action. Removing the starting element during reveal does not itself count as focus movement. StrictMode effect replay does not consume Mount twice.
- **Limits**: no focus is promised inside terminal inputs, omitted layouts, hidden Activity, or an input suspended in the reveal commit. Hidden, disabled, or inert elements can ignore focus. Focus scrolling is not corrected when neighboring placeholder heights change. Commands sent to already mounted inputs or targets with no blocking gate can be delivered later to newly mounted positions and cannot be cancelled by a newer request.
- **React 18 development SSR**: `renderToString` emits React's `useLayoutEffect does nothing on the server` warnings because field bindings use layout effects for client commit ordering. These development warnings do not change the server HTML; React 19 and production rendering do not emit them.
- **SSR and hydration**: every field renders on the server and hydrates unchanged. Gating applies to branches and children added after hydration and requires `IntersectionObserver`. Browsers without it render eagerly with a development warning; the server does not warn.
- Placeholders carry `[data-path]` and a `[data-deferred]` marker — style via CSS attribute selector or the `Placeholder` component (`{ node, height }`). Space reservation always belongs to `estimateHeight`; `Placeholder` only fills visuals.
- Children prepared during hydration retain their eager path even when a custom branch input first renders them later (for example, collapsed tabs or accordions): only this hydration decision is baked at preparation. Outside hydration, a prepared deferred gate catches up to the latest option revision when it first mounts; an intervening threshold or eagerCount change can therefore make it mount directly as an input.
- Benefit scales with form size; small forms gain nothing (hence opt-in).

Options on `Form` apply after mount without changing its key. Turning virtualization off reveals every waiting placeholder and stops observation/backfill; turning it back on gates only unrevealed or new nodes. Mounted fields stay mounted, including fields mounted while it was off. Threshold/eagerCount changes affect waiting and new fields; rootMargin/backfill changes restart waiting observation; estimateHeight/Placeholder changes only update placeholder presentation. Equal primitive values and callback references do not restart observation. Node values, state and errors remain unchanged. FormProvider does not expose this prop.

An unrelated option change preserves a pending focus request. If an option change reveals its gate, its still-eligible target is focused in that reveal commit before the request ends; removing its position ends the request after removal is confirmed.

For a single huge array field (not a huge form), window it manually with a list-virtualization library inside a custom FieldInput, iterating `ChildFields`.

## Input responsiveness at scale

Enable `virtualization` for branches with at least `threshold` children when structural changes interrupt typing. In the 200-item replacement measurement, the longest frame with virtualization off was 62.3 ms; with it on, no frame of 50 ms or more was detected. Same-window mount medians (ms) show the trade-off:

| Form         | Off: eager paint / all revealed | On: eager paint / all revealed |
| ------------ | ------------------------------: | -----------------------------: |
| flat-500     |                 51.750 / 51.750 |               31.600 / 174.250 |
| nested-d5-f4 |                 89.250 / 89.250 |                89.700 / 89.700 |
| array-1000   |               201.350 / 201.350 |               59.200 / 473.100 |

Deferred inputs are unavailable to find-in-page, screen readers, and browser autofill until reveal; Focus/Select commands force reveal. This applies while either backfill mode still has placeholders. Every server-rendered field hydrates unchanged and stays revealed across remounts; only branches and children added after hydration are gated. Hydration itself sends no update into Suspense boundaries inside custom branch inputs, so React 18 and 19 keep their server DOM; in React 18 a later update that reaches such a boundary before it hydrates still switches it to client rendering. The default remains off.

- **Validation:** cost grows with schema size. The desktop Chromium 2,000-field flat-form measurement attributed about a quarter of the p95 keystroke cost to validation execution/delivery and its second React commit. The cold, non-burst validation-on minus validation-off input-event dispatch difference was about 1.3 ms median / 2.9 ms p95. For very large forms, use `validationMode={ValidationMode.OnRequest}` and validate on demand or submit.
- **Custom input styling:** in that 2000-input diagnosis, `input { contain: strict; width: 153px; height: 21px; }` cut forced layout per keystroke from 2.5–3.8 ms median to 0.42–0.47 ms median; a plain block wrapper did not help. Give contained inputs an explicit size and check your layout.
- **Consumer state:** for expensive application rendering in `onChange`, wrap your own update, e.g. `onChange={(value) => startTransition(() => setValue(value))}`. Root `onChange` remains synchronous by design. The consumer-state fixture's event-processing median/p95 was 0.800/5.100 ms plain versus 0.800/4.600 ms with `startTransition`; handler median/p95 stayed 0.400/0.900 ms in both. These fixture results do not promise a speedup for arbitrary consumer work.

## Expression Cost at Scale

Heavy controls expressions run on every dependency tick. Move reductions out of expressions: watch the source array and compute inside the component (`expressions.md` § watch and derived), and keep `watch` lists down to the paths the expression actually reads.

## Validation timing

For validation timing, debouncing, local text and slow validators, see [validation UX](validation-ux.md).
