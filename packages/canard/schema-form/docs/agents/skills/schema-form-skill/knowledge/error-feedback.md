# Write useful field and section messages

Choose copy for an input error separately from the validation rule and its visibility.
Use public imports from `@canard/schema-form`; the examples use `FormProps`, `JSONSchema`, `FieldInputProps`, and `useChildFieldErrors`.
For validation timing and server-error delivery, read [validation UX](validation-ux.md).

## Explain a validation failure in the user's language

With the built-in formatter, put keyword-specific copy under `presentation.errorMessages`.
Use a locale dictionary when the same schema serves multiple languages, and pass `context.locale` on Form or FormProvider.
A `default` message handles a keyword without its own configured message:

```ts
const messageSchema = {
  type: 'string',
  presentation: {
    errorMessages: {
      minLength: { en: 'Use at least {limit} characters: {value}' },
      default: 'Check this value',
    },
  },
} satisfies JSONSchema;
```

The formatter takes the keyword entry unless it is missing or an empty string, otherwise `default`, and then the locale within the entry it took.
A missing locale in a selected keyword dictionary falls back to the issue's original message, not to the default dictionary.
An issue without `error.keyword`, or a selected message that is empty or unresolved, keeps the original message.
Placeholders use `error.details` supplied by the validator and the node's current value for `{value}`.
Each key replaces its first placeholder occurrence; keep each placeholder once rather than treating this as a template engine.
Formatting changes presentation only: raw `getErrors()` and `node.errors` still contain the original issues.

## Include markup or application context in a message

Pass `formatError` when application copy needs React content or information outside the schema.
It replaces the selected default/plugin formatter, so implement the fallback you need instead of assuming schema messages run first:

```tsx
const formatError: NonNullable<FormProps['formatError']> = (
  error,
  node,
  context,
) => (
  <strong>
    {String(context.heading)}: {node.path || 'form'}: {error.message}
  </strong>
);
```

Supply this function as Form's `formatError` and `context={{ heading: 'Please correct' }}`.
Use the [configuration lifetime guidance](field-input.md) when choosing the formatter function.
Read changing application data from its context argument instead of closing over an initial locale.
Printing raw node errors bypasses formatting. For formatted feedback inside an input or renderer, follow [useFieldErrors](validation-ux.md#read-one-fields-errors); a layout can instead place Form.ErrorMessage.
Keep the formatter free of writes: producing an error message must not edit the field or start another validation.

## Summarize errors for a section

Use `useChildFieldErrors(node)` in a branch input to read the current direct children's errors.
The arrays follow `node.children` order, including changes to that order; they are not a recursive list of all descendant issues.
Pair each formatted message with that child's visibility when a section should show only individually eligible messages:

```tsx
function SectionInput({ node, ChildFields }: FieldInputProps) {
  const { childErrorVisibleList, formattedErrors } = useChildFieldErrors(node);
  return (
    <section>
      {ChildFields.map((Child, index) => (
        <Child key={index} />
      ))}
      <ul aria-label="Section errors">
        {formattedErrors.map((message, index) =>
          childErrorVisibleList[index] && message != null ? (
            <li key={node.children![index].path}>{message}</li>
          ) : null,
        )}
      </ul>
    </section>
  );
}
```

Mount this component through `fieldInputMap` or a field input definition that matches the branch schema. Pair an inline component with `options.terminal: false` to keep child fields available. On a strategy switch, existing issues keep their `dataPath` and move to the current owner. The terminal editor owns issues inside its payload, and live children can own them again after reopening.
It retains ChildFields because a section owns layout, not the whole object value.
Choose whether the section or each input owns the displayed messages to avoid duplicate feedback.
The hook's raw `errorMatrix` is ungated and `formattedErrors` contains the first issue per child.
`formattedError` picks the first non-null formatted child message; `errorVisible` is true when the parent or any child is eligible.
Consequently `errorMessage` can be the first child's message when a different child makes the section eligible; it is a group summary, not a per-child visibility filter.
The hook does not exclude inactive or hidden children; check `isActive` and `isVisible` on each child yourself if they must be absent.
Passing `true` for `disabled` returns empty errors and no visibility without changing the form's errors or validation; switching it back to `false` shows eligible messages at once, without waiting for pending validation.

## Show feedback for values without an input

Read `node.unboundErrors` on the nearest live branch for issues whose first missing path segment has no field definition. Use each issue's full `dataPath` to identify the affected value, and subscribe to `FieldNodeEventType.UpdateUnboundError` to refresh custom feedback. The default renderers omit this list.

An AJV `false schema` issue uses the rejected value's path. Look in `errors` on its live field, on a terminal node editing the enclosing value, or on the live branch one segment above an absent child. This last rule applies even to a defined child that is currently inactive. A deeper issue follows the ordinary rule for unbound issues. For `propertyNames`, read the rejected name from `rejectedKey` on the issue at the containing object's path.

## Check the result the reader will see

Check configured keyword copy, missing-locale fallback, and a keyword using default copy.
For a custom formatter, assert the returned markup and context-dependent text as well as the unchanged raw issue.
For a section, leave its first invalid child untouched, touch a later invalid child, and check that your chosen per-child policy displays only that later message.
Clear the source errors and check that the summary disappears; a hidden message alone does not prove the issue was removed.

The child-error aggregate deliberately includes hidden children. FieldRenderer and useFieldErrors visibility still require isPresent; the aggregate does not apply that filter.

Use the supplied id for a custom focusable control and native radio names, and FieldRenderer.labelId for group titles; [the identifier contract](field-input.md#control-identifiers-and-author-responsibility) keeps these separate from the data path, while the name prop always remains the leaf name.
