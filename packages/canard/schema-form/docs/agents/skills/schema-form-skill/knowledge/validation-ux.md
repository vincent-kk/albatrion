# Validation UX

Choose when to validate separately from when to show errors. A stored error is not automatically a message the user should see.

Use public imports from `@canard/schema-form`. These examples assume an application-selected `validator` (`ValidatorFactory`); register a validator plugin in application setup or supply that factory to Form. Without a validator, an empty list is not evidence that the schema passed.

## Choose the validation moment

- `OnChange` schedules validation after loading and after value changes. Load validation, described below, produces the initial verdict only if no later validation request has superseded it. Continuous edits are grouped, with a trailing run when they stop and a 100 ms cap measured from the last automatic run that started.
- `OnRequest` prepares validation after loading but produces no verdict until `validate()` or submit. Edits alone can leave the previous errors in place. A schema without `if` conditions still compiles in the background after the first paint.
- A load is the start of a form's tree: first mount, same-schema `reset()`, root-replacing `reset()`, `rebuild()` or a validator change. Only the newest load runs this load work, once, after the next frame, including with `errorVisibility={ErrorVisibility.Always}` or `ErrorVisibility.Always`; a load replaced before that frame is not validated on its own, and `None` runs none.
- `None` skips whole-schema validation, including explicit requests; it does not provide a successful verdict. Conditional if guards can still run while fields settle.

Explicit validation and submit start immediately in validating modes. Await the result instead of reading errors immediately after render or after a change. With a validator in a validating mode, submit validates the value captured by that call; invalid input rejects its promise and does not reach `onSubmit`. In `None`, or without a validator, submit passes the captured value to `onSubmit` without a verdict. For an imperative submit flow, call `revealErrors()` when you want to reveal untouched fields.

A native submission (Enter in a field, or a submit button inside the Form) handles an invalid verdict itself: the Form reveals its errors, as `revealErrors()` does, and focuses the first invalid field in tree order. Nothing reaches `onError` or the host's `reportError`, and `onSubmit` is not called. It neither reveals nor focuses when error display is disabled: the Form's `errorVisibility`, else the FormProvider's, is `ErrorVisibility.Never`. A field's own `ErrorVisibility` state still wins over that policy. A Form with `disabled` or `readOnly` reveals without focusing, and when the chosen field's input cannot take focus (for example an omitted input or one suspended during reveal), focus stays where it is. Nested virtualization gates open to the exact target; live-option handling, cancellation and limits follow [arrays and scale](./arrays-and-scale.md#render-level-virtualization-built-in). Tree order is screen order only for default rendering. The handle's `submit()` and `useFormSubmit` still reject with the verdict and reveal nothing.

Mode changes apply at commit to the existing tree. Switching to None cancels pending publication and clears validator-produced errors only; external errors remain. Other transitions keep errors. None → OnRequest prepares compilation only. None or OnRequest → OnChange validates the current snapshot once in the next shared post-frame slot, unless an earlier whole-root request replaces it; subtree validation does not. Same effective modes do no extra work. Late results and failures from a retired mode never publish, but explicit promises still settle. A mode toggle does not retry a failed compilation.

## Show errors after the relevant interaction

Use `ErrorVisibility.AfterTouch` for feedback after blur, or `ErrorVisibility.AfterEditAndTouch` when both editing and blur should be required. Programmatic `setValue` does not simulate user input in a test; what marks a field edited is described in [interaction state](interaction-state.md).

A custom input publishes edits through `onChange` and renders messages behind `errorVisible`; this input also sets Touched on blur so a test can assert immediately (when Form records Touched itself is described in [interaction state](interaction-state.md)):

```tsx
function NameInput({ inputId, value, onChange, node }: FieldInputProps<string>) {
  const { errors, errorVisible } = useFieldErrors(node);

  return (
    <>
      <input
        id={inputId}
        aria-label="Name"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
        onBlur={() => node.setState({ [FieldNodeState.Touched]: true })}
      />
      {errorVisible && errors[0] && (
        <span role="alert">{errors[0].message}</span>
      )}
    </>
  );
}
```

This input prints the validator's raw message, so `presentation.errorMessages` and `formatError` do not apply to it; to keep formatted copy inside an input, use [the field error hook's errorMessage](#read-one-fields-errors).

Let this input own its message instead of drawing it again in the surrounding renderer:

```tsx
const InputOnly = ({ Input }: FieldRendererProps) => <Input />;
```

In `OnChange` mode, an error that newly becomes eligible to show waits until pending validation settles (about two frames when none is pending) or until the form's `validate()` verdict is accepted, so an older verdict never looks like the answer to new input; hiding is immediate. An already visible error can remain until the next verdict. Raw FieldRenderer `errors`, the values `Form` children and `Form.Render` receive, `node.errors` and `getErrors()` are not filtered by this policy. OnRequest and None use the live display policy without this hold. A child node's `node.validate()` routes its verdict to its own subtree, keeps pending automatic validation and releases nothing.

## Declare required and conditional fields

`required` checks property presence in the emitted value; content constraints check whether that value is acceptable. The name below can be present but too short, so checking only for a `required` error misses invalid input:

```ts
const nameSchema = {
  type: 'object',
  required: ['name'],
  properties: { name: { type: 'string', minLength: 3 } },
} satisfies JSONSchema;
```

Declare a conditional input and its requirement together. The validator also evaluates the condition, so it needs the same rule as the form:

```ts
const receiptSchema = {
  type: 'object',
  properties: { receipt: { type: 'boolean' } },
  allOf: [
    {
      if: { properties: { receipt: { const: true } }, required: ['receipt'] },
      then: {
        properties: { email: { type: 'string', minLength: 3 } },
        required: ['email'],
      },
    },
  ],
} satisfies JSONSchema;
```

Verify both directions: selecting receipt creates a required email input; clearing receipt removes that branch and its value from the output. Hiding with `controls.visible` alone keeps the value and does not waive required; a hidden field keeps its aggregate errors. When a `oneOf` or `anyOf` branch is not active, issues that only that branch produced are not shown on its fields; `getErrors()` and the `validate()` result still list them.

`if` guards are synchronous: asynchronous formats or keywords cannot decide conditional field participation. Whole-schema validation may be asynchronous.

## Verify value, verdict, and displayed message

Configure the name example with the chosen validator and display policy. Keep `validator` stable across renders using the [validator setup guidance](./plugin-system.md#custom-validator):

```ts
const formProps = {
  jsonSchema: nameSchema,
  defaultValue: { name: 'ab' },
  validatorFactory: validator,
  validationMode: ValidationMode.OnRequest,
  errorVisibility: ErrorVisibility.AfterTouch,
  fieldInputMap: { '/name': NameInput },
  FieldRenderer: InputOnly,
};
```

This Testing Library/Vitest check uses React's `createRef`. It starts with an invalid value, awaits a verdict, then blurs the field to reveal it:

```tsx
const formRef = createRef<FormHandle>();
const view = render(<Form ref={formRef} {...formProps} />);
expect(formRef.current!.getErrors()).toEqual([]);
await act(async () => {
  await formRef.current!.validate();
});
expect(formRef.current!.getErrors()).toEqual([
  expect.objectContaining({ dataPath: '/name', keyword: 'minLength' }),
]);
expect(view.queryByRole('alert')).toBeNull();
fireEvent.blur(view.getByLabelText('Name'));
expect(view.getByRole('alert').textContent).not.toBe('');
```

Then type a valid name, await `validate()`, and assert the output value, an empty error list, and no alert. For OnChange, wait for the observable verdict and message; one microtask is not proof of completion. For OnRequest, assert that editing alone produces no new verdict. For `None`, assert that `validate()` resolves to an empty list and that the validator's whole-schema `compile` is not called; do not label that case valid.

## Deliver server errors through the form

Pass server issues through Form's `errors` prop with a field `dataPath`. The display policy still applies; use the handle’s `revealErrors()` to reveal them after a failed submission. In the mounted name example:

```tsx
const serverErrors: ValidationIssue[] = [
  { dataPath: '/name', keyword: 'server', message: 'This name is taken.' },
];
view.rerender(<Form ref={formRef} {...formProps} errors={serverErrors} />);
act(() => formRef.current!.revealErrors());
```

A successful schema validation does not clear external issues. A field that leaves the form, with its row or by a condition, takes the server errors it showed with it, also out of `getErrors()`. Replace the prop with an empty list when the server error is no longer relevant; assert both `getErrors()` and the message after adding and clearing it.

Use an empty `dataPath` for a root issue; `/` addresses a child with an empty name. For a node-local message, use its `setExternalErrors`/`clearExternalErrors`; these issues also appear in form-wide `getErrors()`, and clearing them removes them from that aggregate. Typing into the affected field clears its server error through the input’s `onChange`. A rerender that passes an `errors` array with unchanged content does not bring that error back; pass different content to show a new server error.

For message copy and section summaries, read [error feedback](error-feedback.md). For interaction flags, unsaved changes and reset, read [interaction state](interaction-state.md). For `onError` origins and operation recovery, read [validation failures](validation-failures.md).

## Account for display timing limits

Debounce input publication in FieldInput when needed; validation scheduling groups published edits rather than buffering the widget's local text. Validation still completes in background tabs and without `requestAnimationFrame`: the form falls back to a task, and to a 100 ms timer when a frame never arrives.
Background tabs throttle that timer, and a slow validator delays the result. Schemas with `if` compile those conditions when the form is built or a condition is first evaluated.

If your application changes `context` contents on every frame, newly eligible messages in `OnChange` mode can stay hidden until those changes stop. A fresh function counts as changed content; a fresh Date, Map, array or plain object with equal contents does not. Form and FormProvider compare those supported values by content. URL, URLSearchParams and opaque class instances compare by reference: a new instance updates controls even when enumerable properties look equal. Mutating the same instance in place is not detected; replace it to publish a change.

Known display limits: when React defers a field's render (a transition, Suspense or time slicing) past the next result, its message can appear without waiting; a write between a result and the next paint can leave that result's message visible for one or two frames. Writes grouped in one public `node.batch()` or `visitSubtree()` walk count as a single state for the hold, while separate public calls inside one React batch still count their intermediate states. The renderer and the input count only active and visible fields for the hold (see [error feedback](error-feedback.md) for `useChildFieldErrors`). Check timing-sensitive transitions in the real UI.

The live base policy is `Form.errorVisibility ?? FormProvider.errorVisibility ?? ErrorVisibility.AfterEditAndTouch`. The string enum has six values: `Always='always'`, `Never='never'`, `AfterEdit='afterEdit'`, `AfterTouch='afterTouch'`, `AfterEditAndTouch='afterEditAndTouch'`, and `AfterEditOrTouch='afterEditOrTouch'`. Booleans, numbers and arbitrary strings are rejected.

`revealErrors()` temporarily selects Always; `resetErrorVisibility()` restores the latest base policy. Neither validates nor writes node state. A committed base-policy change, reset, rebuild or root replacement clears the Form reveal. A same-value rerender or a Provider change masked by a Form prop keeps it. Returning to an earlier policy does not revive a cleared reveal; abandoned renders do not clear it.

`FieldNodeState.ErrorVisibility` is a node override: undefined inherits, true allows display, and false suppresses it, including during Form reveal. Clear only this key with `node.setState({ [FieldNodeState.ErrorVisibility]: undefined })` to inherit without clearing Edited/Touched. Renderer and input visibility still require `isPresent` and follow OnChange release rules. `useChildFieldErrors` preserves its aggregate contract including hidden children, returning `errorVisible` and `childErrorVisibleList` without a presence filter. Raw errors remain available independently of display.

An invalid JavaScript policy reports `FormErrorCode.InvalidErrorVisibility` once per committed invalid value with origin `load`, without a RenderFailed boundary error. An initially invalid policy prevents tree construction and shows the load fallback; a later valid policy constructs the tree. An invalid live change preserves the current tree, values, interaction state and last valid policy; a valid replacement applies live. The next invalid occurrence after recovery reports again. Explicit Form configuration takes precedence over Provider configuration.

## Read one field's errors

`useFieldErrors(node)` returns `{ errors, errorVisible, errorMessage, formatError }`. A FieldRenderer group already receives these four values as props and reads those props; calling the hook there adds an unnecessary subscription. The hook is for real inputs, frames and part renderers. errors is the raw list; errorMessage is the first non-null formatted message, or null when hidden or absent. formatError returns null while display is disallowed. Use it inside a real input, InputRenderer, LabelRenderer or ErrorMessageRenderer, under the node's own Form; another Form supplies the wrong display settings.

Only the component calling the hook opts into this field's value, state, error, controls, schema and path changes and the form's renderer settings. The result object keeps its reference while all four values are Object.is-equal. An input without the hook re-renders only when its props change; an error-only or interaction-state-only change (Edited, Touched, an ErrorVisibility override) does not render it unless a deferred Refresh is applied at that moment. An input that reads errors or node.state during render uses useFieldErrors or useFieldNodeTracker. Use the hook when the input needs feedback, and choose one owner for visible messages to avoid duplicates:

```tsx
const ErrorAwareInput = ({
  node,
  inputId,
  defaultValue,
  onChange,
}: FieldInputProps) => {
  const { errorMessage } = useFieldErrors(node);
  return (
    <>
      <input
        id={inputId}
        defaultValue={defaultValue}
        onChange={(event) => onChange(event.target.value)}
      />
      <span role="alert">{errorMessage}</span>
    </>
  );
};
```

Import useFieldErrors and FieldInputProps from `@canard/schema-form` and supply ErrorAwareInput through the usual input selection. Unlike printing raw errors, this preserves the configured formatting.

During a transition or hydration, React can pause a component’s render while error display becomes permitted. The hook can then lag by one committed render and catches up after that commit. A formatter reading sibling values, module state or time that it does not subscribe to can differ until the next update of the node properties it observes. Prefer its arguments. A throw while formatting the field’s own message replaces that field with its fallback. After a field fails, replacing `formatError` retries its render once. If that retry also fails, subsequent formatter changes keep the fallback and the form reports the failure once. Replacing a part renderer can retry the field again. When only an input’s own `useFieldErrors` call throws, its input boundary owns the fallback and formatter replacement leaves that input boundary in place.

Custom inputs and plugin renderers follow [control identifiers and author responsibility](field-input.md#control-identifiers-and-author-responsibility): use the supplied id on a focusable control, labelId for a group title, and the scoped id as a native radio group name. The name prop always remains the leaf name; path stays the data pointer.
