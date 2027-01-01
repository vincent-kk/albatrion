# FieldInput Selection

How the engine decides which input component renders a field, and the contract a custom input must honor. The props interface (`FieldInputProps`) is fully typed — enumerate it from `dist/*.d.ts`; the resolution priority list lives in SKILL.md.

## Definition Matching (`test`)

A `FieldInputDefinition` matches via `test`: either a partial-match object or a predicate over `FieldInputHint`:

```typescript
const definitions: FieldInputDefinition[] = [
  { test: { type: 'string', format: 'password' }, Component: PasswordInput },
  {
    test: (hint) => hint.type === 'string' && !!hint.jsonSchema.enum,
    Component: SelectInput,
  },
];
```

`FieldInputHint` carries `type`, `format`, `path`, `nullable`, `jsonSchema`, and `inputType` — a **custom discriminator you place under the schema node's `presentation`** (`{ type: 'string', presentation: { inputType: 'markdown' } }`) precisely to target it from `test`. Without knowing `inputType` exists, schema-targeted custom inputs devolve into brittle path matching. `nullable` says whether the types that apply now take `null`, so a `test` that reads it can choose another input while a condition excludes `null`. A `test` runs again when the settings of the field itself change or its `misfit`, `required` or `nullable` does, not when a child under `jsonSchema.properties` does, so choose an input by the field's own settings.

`properties` beside a `$ref` add fields to its target: the target's fields come first in their own order, the added ones follow, and a field declared in both places stays where the target has it.

The input matcher and renderer read the same effective `presentation`. A `$ref` use can supply `required` or `FieldInputProps` and keep the target's `inputType`. Resolve each key separately. The use wins over the target, an applied fragment wins over the field, and later fragments win at the same rank. A key set to `undefined` counts as omitted. Turning off a fragment removes its unique keys and restores any earlier values it covered.

Each key supplies its whole value. To change a placeholder in `FieldInputProps`, include any other props you still want on that input. This one-level rule also applies to `style`, `errorMessages` and custom keys.

## Path Matching (`fieldInputMap`)

```typescript
fieldInputMap: {
  '/settings/theme/color': ColorInput,
  '^/settings/': SettingsInput,
}
```

| Key                                                                                | Meaning                                                                             |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Starts with `^`                                                                    | `RegExp.test` against the escaped node path; add `$` to anchor the end.             |
| Starts with `/` or `#/`, contains a segment exactly `*`, and does not end with `/` | Each `*` consumes one segment (array index or object key); other segments are text. |
| Otherwise                                                                          | Exact text after canonicalizing absolute pointers; relative text matches no node.   |

Names use path escaping: `/` → `~1`, `~` → `~0`, a name exactly `*` → `%2A`. `%` has no special meaning in a key: `'/rate(%)'` selects the property `rate(%)`; only a name exactly `*` uses `%2A` for the star. `''` and `'#'` are the root; `'/'` is an empty-name child. `**`, parentheses and brackets are literal in non-pattern keys; there is no recursive wildcard or warning.

Inside a `^` pattern, `*` is a quantifier: use `[^/]+` for one nonempty segment. First matching key wins regardless of kind; put exact keys before wildcards before patterns, and local exceptions before spreading a shared map. Pattern-mapped branches must render `ChildFields` ([contract below](#custom-input-contract)). See the [path recipes and silent-key behavior](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/schema-reference#input-map-keys) and [migration table](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/migration-from-0x#input-map-keys).

For string-valued settings, the mapped `SettingsInput` renders branch children and edits terminal values:

```tsx
const SettingsInput = (props: FieldInputProps) =>
  isTerminalNode(props.node) ? (
    <input
      id={props.inputId}
      aria-label={props.path}
      defaultValue={String(props.defaultValue ?? '')}
      onChange={(event) => props.onChange(event.target.value)}
    />
  ) : (
    <section data-testid={props.path}>
      {props.ChildFields.map((Child) => (
        <Child key={Child.key} />
      ))}
    </section>
  );
```

## Skip Remounts for a Controlled Input (`controlled`)

The form requests a refresh for live fields in a reset's scope and for a write that touches a field whose reading differs from what its input shows. An uncontrolled input that has drawn no child fields remounts with a new `defaultValue`. A container that has drawn child fields keeps its DOM even when the children are hidden. Each child handles its own refresh. A component declared `controlled: true` keeps its DOM, focus and local state and reads `value`. An explicit `refresh(path)` waits for attached children to detach before replacing an uncontrolled container.

```tsx
const valueReading: FieldInputDefinition[] = [
  { test: { format: 'legacy' }, Component: DefaultValueInput },
  { test: { format: 'live' }, Component: ValueInput, controlled: true },
];
```

- Declare it as an optimization where it pays: a field recalculated by `derived` or `inject` on every keystroke of another field, or a widget that is expensive to mount.
- Declare it only when the component keeps no copy of the value. A draft copied into state or a ref would survive a reset, and a callback the input issued before a caller write is still accepted. `formRef.current?.remount(path)` still replaces the input.
- Leave it out for a component that reads `defaultValue`; nothing else is required of it.
- The sibling schema key `presentation.required` controls the display indicator; see [the required override contract](#hybrid-parents-write-child-values-through-the-parent).
- A schema declares the same thing per field with `presentation.controlled`; that is the only place to declare it for an inline `presentation.FieldInput`, a `fieldInputMap` component, or a `FieldInput` passed to `Form.Input`, `Form.Field` or `Form.Render`. `false` on either side wins, so a schema can switch a controlled definition back to remounting for one field.
- A direct input write preserves the emitting input. For a parent override, use the [hybrid parent contract](#hybrid-parents-write-child-values-through-the-parent).

Built-in string, number and date-format inputs draw from `value` with `presentation.controlled: true`. With the field value unchanged, the controlled built-in number input keeps text the browser cannot read yet, such as `-` or `1e`, until it becomes a number or the input loses focus.

React's native input comparison has these limits:

- Resetting to the same number can preserve text such as `1.0`.
- Replacing text while the caret is in the middle moves the caret to the end.
- An incomplete segment of a native date input reverts to the delivered value.
- A native date input switches to text after receiving a value the format cannot display. A remount selects the native type again when the value fits.

During composition, a custom controlled input keeps its latest directly emitted text when a rule on the same field rewrites it, and receives the field value when composition ends. A refresh from any other write, including an application call to `setValue`, a reset, a write by another field's rule, or a hybrid parent's relay, delivers the field value immediately, and the input still accepts later edits.

The input owns drafts outside composition, such as an incomplete number like `1.`, and the caret position after a replacement in the middle of the text.

## Custom Input Contract

The default union input renders live child fields when available. Its text fallback keeps the draft locally and sends the typed text once per readable edit, or `undefined` on clear. It keeps unread drafts in the box until blur restores the field's current reading. A change to the accepted types sends no input write. If the reading changes, the binding replaces the input once. Use `setValue` or a custom input to explicitly choose a value's kind.

The strategy of a union with child fields follows the kind of its value, so it can change on the first character that the user types. The binding keeps the input mounted across that change. A custom `FieldRenderer` that reads `node.strategy` must keep the same elements around `Input` for both strategies of a union. Otherwise React replaces the input, and the user loses the caret.

The `value` prop follows the [field's current reading](value-acceptance.md). An object or array without a value reads `undefined`, also at a custom input that draws the whole container; `{}` and `[]` arrive only when the field holds them. A text editor for a non-string field keeps incomplete text such as `1.` or `-` locally and emits an accepted value or `undefined` through `onChange`. Read `misfit` on every render. A mounted input receives a change to `misfit` even when its `value` stays the same. Include the flag in any custom props comparison. At a field with `misfit`, emit an empty value (`undefined`, `[]` or `{}`) only on a user edit because emitting it clears the stored unread source.

The built-in text and number inputs emit `undefined` through `onChange` when the user empties them. For an item in a branch array, this clear leaves [`undefined` at that position](arrays-and-scale.md#array-output-filters-omittrailingempty--omitempty) if the position survives trimming.

- Connect the optional `focusRef` prop to one control's React `ref`. A DOM anchor must be a connected element in the same document as the input container. You can also connect a public component handle with a synchronous `focus()` method. Let the control provide its own keyboard behavior and disconnect an imperative handle when it cannot receive focus.
- `focus(path)` calls the eligible target once. Without one, it chooses the first in DOM order matching `[data-focus-target], input, textarea, select, button`. When you fill an empty array slot, automatic focus looks for an anchor on the new item's input within that row, then uses the same DOM fallback within the row if needed. A fallback marker belongs on an already focusable element. Mounted-target detection checks native disabled controls and `aria-disabled="true"`.
- Destructure `focusRef` before forwarding the remaining props to a control.

```tsx
type SearchControlProps = Pick<FieldInputProps, 'focusRef' | 'inputId'> & {
  placeholder?: string;
};

function SearchControl({
  focusRef,
  inputId,
  ...attributes
}: SearchControlProps) {
  return <input {...attributes} id={inputId} ref={focusRef} type="search" />;
}
```

- Read either `value` or `defaultValue`, never both; mixing them gives React two competing value owners.
- Call `onChange` with the right `SetValueOption` for objects (`Merge` vs `Overwrite`).
- A custom input on a non-terminal object/array **must render `ChildFields`** — otherwise its children silently vanish:

```tsx
const ObjectLayout: FC<FieldInputProps<Record<string, any>>> = ({
  ChildFields,
}) => (
  <div className="grid">
    {ChildFields.map((Child, index) => (
      <Child key={index} />
    ))}
  </div>
);
```

Register this input through `fieldInputMap` or a field input definition that matches the object schema. Pair an inline `presentation.FieldInput` with `options.terminal: false` when it needs to render child fields. Check the live `node.strategy` in inputs that support both layouts, since the strategy can change while the node handle survives.

## Hybrid parents: write child values through the parent

A hybrid branch renders `ChildFields` and overrides each child's `onChange` to write the parent value. Use a functional parent update so two children emitting during one event or batch preserve both values; spreading the parent's rendered `value` can overwrite an earlier edit from that same event. Pass this schema to `Form`:

```tsx
const HybridObject = ({
  ChildFields,
  onChange,
}: FieldInputProps<Record<string, unknown>>) => (
  <>
    {ChildFields.map((Child) => (
      <Child
        key={Child.key}
        onChange={(input) =>
          onChange((prev) => ({ ...prev, [Child.field]: input }))
        }
      />
    ))}
  </>
);

/** Keep the inline object input nonterminal so it can render its children. */
const hybridSchema: JSONSchema = {
  type: 'object',
  options: { terminal: false },
  presentation: { FieldInput: HybridObject },
  properties: {
    first: { type: 'string' },
    last: { type: 'string' },
  },
};
```

The overridden child callback receives the **evaluated value**, never the updater function the child may emit. Store `input` directly. The parent is still free to call its own `onChange` with an updater, as above. Follow the [custom input registration rule](#custom-input-contract) when registering this branch input.

A synchronous parent commit preserves the emitting child's DOM, focus and local draft when its final value is exactly what it emitted. Primitive values compare by value; objects and arrays must keep the same reference. Sibling callbacks use the current parent callback. Other changed children still receive their own updates.

For an input without a controlled declaration, these limits apply:

- **The parent transforms the value, or a `derived`/`inject` rule changes it:** the final value differs, so the child remounts to display it. Use an input that draws from `value` and declare `controlled: true` on its definition, or `presentation.controlled: true` on its schema ([controlled inputs](#skip-remounts-for-a-controlled-input-controlled)). Custom inputs must read `value` themselves for the declaration to control their display.
- **The callback writes later, for example after a debounce:** the later write remounts the child if it changes what the input shows. Commit the input value synchronously and debounce a separate side effect, or use a value-driven controlled input when delayed display is intentional.
- **The parent copies an emitted object or array:** the refresh comparison checks the contents of plain objects and arrays. An equal copy keeps the input.
- **The parent rejects the input by making no write:** the node keeps its previous value, but the undeclared input's typed draft stays on screen. Rejection alone does not restore the displayed value; explicitly refresh it if that is the desired behavior.

`value` and `defaultValue` cannot be overridden: write values through `onChange`. The shared display-only `required` value comes from a boolean override on Child, Form.Input, Form.Render or Form.Field, then boolean `presentation.required`, then `node.isRequired`. False is respected; only non-booleans fall through. Parent-only changes after mount reach both renderer and input, including returning to undefined. `required` inside `presentation.FieldInputProps` or `presentation.FieldRendererProps` is binding-owned and has no effect. `readOnly` or `disabled` set to `true` by an override on Child, Form.Input, Form.Render or Form.Field, or inside `presentation.FieldInputProps`, sets the input's prop to `true`; `false` from either cannot lift a Form or field lock. Neither blocks `onChange` or `onFileAttach`: only the Form's locks and the field's own (`readOnly: true`, `controls.readOnly`, `controls.disabled`) make them ignore calls. A renderer author may override only its Input with a boolean required; undefined falls through without clearing the shared value. Validation and input selection hints still follow the schema required constraint. An input that forwards `required` to a native element can still affect browser validation.

## Keep configuration stable for a mounted form

Use immutable definitions and maps, replacing their references when configuration changes. Form and FormProvider apply renderer, formatter and input-definition changes after mount; Form also applies input-map changes. Keep references stable when unchanged to avoid repeated normalization and selection.
Input selection preserves node values, interaction and external errors. The same selected raw component reuses its boundary adapter across map, definition and inline sources. Its DOM survives only while its owning ancestors also stay unchanged. Replacing a parent input recreates descendant DOM and uncommitted drafts, even when child components are unchanged; values, interaction state and errors remain in the nodes. An unrelated map key therefore remounts nothing. A renderer replacement rebuilds the UI subtree that renderer owns, while a formatter change reformats current errors without remounting healthy input DOM. A renderer replacement replaces its error boundary; a formatter replacement retries only a failed boundary. Callbacks retained from replaced or unmounted inputs cannot write values or files, including after A → B → A selection.
An invalid live map reports `FieldInputMap` with origin `load` once and retains the last valid map and tree. Replacing it with a valid map also recovers an initial load fallback without remounting.

`Form.Field`, `Form.Render` and `Form.Input` retain their own component props at mount: `FieldInput`, `FieldRenderer` and `Wrapper` on `Form.Field`; `children`, `FieldInput` and `Wrapper` on `Form.Render`; `FieldInput` on `Form.Input`. Read changing data through the received context or a hook inside those components, or replace that element's key when its local component configuration must change.

`context` has a different role: it is live application data compared before propagation. Plain objects, arrays and supported built-ins such as Date and Map compare by content, so an equal fresh plain object retains the snapshot; URL, URLSearchParams and other class instances compare by reference ([validation UX](validation-ux.md#account-for-display-timing-limits)). Changed content propagates to the current tree and can affect controls and validation freshness without rebuilding it.
Keep callbacks and identity-sensitive values inside context stable when they have not changed, so new identities do not create artificial context changes.
This recommendation avoids unnecessary renders/comparisons and unintended semantic updates; it is not a claim that every new prop reference destroys state.

## Bound parts and input frames

A FieldRenderer assembles its supplied Label, Input and ErrorMessage. Label supplies htmlFor equal to the input’s Form-scoped id and an opaque title id supplied as `labelId`, shared with the input’s `labelId` prop. A custom input uses its `inputId` prop as its element id; `path` remains the JSON Pointer for data lookup. Every input receives the leaf name (key or array index) in its `name` prop, regardless of presentation.inputType or the selected input definition. A radio input uses its `inputId` prop as the native group name instead of forwarding `name`, including in custom inputs. Native radio FormData keys therefore contain the Form scope and full field path, while FormHandle values retain their schema keys. Use distinct `identifierPrefix` values for independent server-rendered roots and for roots that use separate copies of `react-dom` to render Forms in the same document. This includes separately bundled applications, micro-frontends and widgets. Each renderer copy starts the client `useId` sequence at the same value, so a label click can act on another application’s input when the prefixes collide. Pass each server-rendered root’s prefix to both `renderToString` and `hydrateRoot`. Label without children shows the field's name (key or array index), not the schema title; undefined children also use that name, while null empties it. ErrorMessage has no default content: pass errorMessage yourself. Explicit props override defaults even when undefined, except Label children; node always stays bound. Extra props reach the registered renderer. Label and ErrorMessage receive no context automatically: pass it explicitly when needed. The default group and bundled plugin groups pass no context to the parts; Form.Label and Form.ErrorMessage pass the form context. A renderer that reads context must tolerate its absence. Reuse style objects so part memoization can skip unchanged props:

```tsx
const NOTE_STYLE = { color: 'crimson' };
```

```tsx
const PartsGroup = ({
  isRoot,
  Input,
  Label,
  ErrorMessage,
  errorMessage,
  context,
}: FieldRendererProps) =>
  isRoot ? (
    <Input />
  ) : (
    <div>
      <Label context={context} />
      <Input />
      {errorMessage != null && (
        <ErrorMessage style={NOTE_STYLE}>{errorMessage}</ErrorMessage>
      )}
    </div>
  );
```

`<Input unwrapped />` and `<Form.Input unwrapped />` bypass the frame. Keep unwrapped constant per position: while a frame is selected, toggling it on a bound Input replaces the input; toggling it on Form.Input remounts the whole field even without a frame. A parent's Child component prop or `presentation.FieldInputProps.unwrapped` is ordinary input payload, not a frame switch.

```tsx
const BareField = ({ Input }: FieldRendererProps) => <Input unwrapped />;
```

The frame is chosen at the consuming position: Form's InputRenderer, then the nearest FormProvider's, then the plugin registry. A FormProvider inside Form children can supply that nearest value. A nearer FormProvider without InputRenderer hides an outer provider’s frame; selection then falls to the plugin. Render children exactly once, unconditionally at an unchanging position. Changing the element or component path from the frame root to children replaces the input: it starts from the current node value, loses focus and ends any in-progress composition. Keep the root/path stable when showing a message:

A selected frame wraps every bound input, including the root (path ""), object and array fields. A group skips it per field with unwrapped, and the frame can branch on its node. The root node’s errors include every descendant’s error, so a frame that marks field error state must not mark the root. Other branches do not automatically aggregate descendant errors. In the example, root output is an intentional form-wide summary; omit that output at the root if each field owns its message:

```tsx
const ErrorFrame = ({ node, children }: InputRendererProps) => {
  const { errors, errorVisible, errorMessage } = useFieldErrors(node);
  return (
    <section
      data-frame={node.path}
      data-field-error={
        (!node.isRoot && errorVisible && errors.length > 0) || undefined
      }
    >
      {children}
      <output>{errorMessage}</output>
    </section>
  );
};
```

This renderer requests errors with the [field error hook](validation-ux.md#read-one-fields-errors); the same hook works in label and error renderers. Parts that do not request it stay presentation-only. For standalone label/error roots, read [layout surfaces](imperative-and-layout.md#layout-surfaces).

## Control identifiers and author responsibility

The package connects Form.Label and bound label parts to the supplied Form-scoped input id. FieldRenderer receives the matching labelId for group titles, and built-in inputs connect their controls or option labels. Label and ARIA associations are document-wide even when native form owners differ.

A single-control custom input must put its received inputId on its focusable control. The package cannot choose an element inside an arbitrary custom component for you. Keep path for data lookup; never use path as a DOM id. No automatic missing-target warning is emitted. This minimal controlled input uses FieldInputProps from @canard/schema-form:

```tsx
const TextControl = ({ inputId, value, onChange }: FieldInputProps<string>) => (
  <input
    id={inputId}
    value={value ?? ''}
    onChange={(event) => onChange(event.target.value)}
  />
);
```

For a composite group, FieldRenderer receives inputId and labelId. Use labelId for its title and aria-labelledby. Inputs receive those same strings and getInputId(key) for additional controls; a key is required, and numeric and string keys with the same spelling are equivalent. A radio group uses inputId as its native name and getInputId(index) for each option. Import the prop types from @canard/schema-form. These identifiers are unique, whitespace-free and opaque: never concatenate suffixes or parse them. Use CSS.escape for selectors. Register a value-driven input with controlled: true:

```tsx
const ChoiceGroup = ({ labelId, Input }: FieldRendererProps) => (
  <fieldset aria-labelledby={labelId}>
    <legend id={labelId}>Choice</legend>
    <Input />
  </fieldset>
);

const ChoiceControl = ({ inputId, getInputId, value, onChange }: FieldInputProps<string>) => (
  <>
    {['One', 'Two'].map((choice, index) => {
      const optionId = getInputId(index);
      return (
        <label key={choice} htmlFor={optionId}>
          <input
            id={optionId}
            name={inputId}
            type="radio"
            checked={value === choice}
            onChange={() => onChange(choice)}
          />
          {choice}
        </label>
      );
    })}
  </>
);
```
