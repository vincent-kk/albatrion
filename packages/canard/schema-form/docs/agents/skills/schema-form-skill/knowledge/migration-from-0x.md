# Migrate an application from 0.x

Use this prompt when the task is to migrate an existing application to the installed schema-form release. Work in the application repository. The application supplies its package manifest, schemas, inputs, renderers and tests; never assume that installing a new package migrated those call sites.

## Read and establish the target

1. Read the application's repository instructions and verification commands. Read the installed schema-form declarations and the [migration guide](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/migration-from-0x), including its linked current contracts. Use the guide's name mapping as the conversion list; do not invent aliases.
2. Record the installed core, validator, UI-plugin and React versions. Use a compatible release combination supplied by the application owner. Ask if the intended target version is missing; do not publish packages or infer an unpublished version from a branch name.
3. Find schema factories, wrappers, custom inputs/renderers, FormProvider use, validators, imperative handles, node subscriptions and tests. Run the existing checks before changing them so baseline failures remain distinguishable.

## Make the conversion

- Remove `onChange` and `onFileAttach` from Form.Input, Form.Render and Form.Field; relay through Child or renderer Input instead. Remove child/layout `value` and `defaultValue` overrides and initialize through Form.defaultValue or write through the parent callback. Move `presentation.FieldInputProps.required` to `presentation.required`; required in either props bag is ignored. For renderer and input `required`, follow [the display override contract](field-input.md#hybrid-parents-write-child-values-through-the-parent).
- Move schema authoring keys into presentation, controls and options using the guide. Search generated schema sources too. Unknown legacy top-level keys do not provide aliases or engine warnings; a successful render alone does not show that the settings applied.
- Move each control a fragment sets for the children it declares [to those children](expressions.md), with one more `../` in each relative path.
- Write a `type` on each field that must [refuse `null`](nullable-branch-nodes.md).
- Check [presentation keys](field-input.md#definition-matching-test) on reused fields and fragments. When overriding `FieldInputProps`, include the complete props object. When overriding [watch paths](expressions.md#watch-and-derived), include every path the formula still needs.
- Rename consumer imports, plugin members, input props, node guards/state and error-display APIs. Convert the error-display settings using the guide’s error-visibility table. Read `schemaType` for integer-specific matching; `type` is the runtime node kind. Multiple non-null kinds produce a `UnionNode`. A union can be a branch when it declares children for an accepted container kind. The default input draws live `ChildFields` or shows the text fallback. Write a value with `setValue` or use a custom input to switch kinds.
- Replace incomplete validator functions with the full validator object contract. Disable AJV value-changing options before bind and move those transformations into explicit application code. Preserve validation verdict tests independently of warning assertions.
- Audit every mount workaround. Change immutable Form/FormProvider setting references directly where live settings apply; retain reset for new schema/default inputs, a stable validator reference for unchanged validation, and explicit remounts only where the composition contract requires them. Test loss of uncommitted drafts when a parent input changes.
- Separate native invalid submission from imperative rejection. Use node errors for field feedback and validate/getErrors for the whole verdict. Do not turn expected invalid native submissions into application incident reports.
- Update observation hooks for absent nodes without violating React hook ordering. Rebind after root replacement and clean up subscriptions. Exercise hide/write/show with retained handles if the application hides a mounted form.
- Verify inferred tuples and optional object keys against the application's submitted-value type. Use matching explicit Form and FormHandle value generics when needed; do not hide migration failures behind `any`.
- For virtualized forms, test enabling/disabling, one-way reveal, exact focus, cancellation on user focus movement, and the application's Suspense/SSR/custom layout. Read `arrays-and-scale.md` for the current limits.

## Example: register the public plugin exports

This block is copied from an executable package consumer test. Import `plugin as antd5Plugin`, `plugin as ajvValidatorPlugin`, and the public `registerPlugin` in the application; register before its first Form render.

```tsx
registerPlugin(antd5Plugin); // 1. UI
registerPlugin(ajvValidatorPlugin); // 2. validator
```

For provider-based wiring and other examples, read `plugin-system.md`, `field-input.md`, `validation-ux.md`, and `imperative-and-layout.md` rather than copying a plugin into an unsupported provider prop.

## Completion evidence

Test API data against the [field reading and load rules](value-acceptance.md), then check [empty array items](arrays-and-scale.md#array-output-filters-omittrailingempty--omitempty) across reset and re-entry. Check [custom input drafts](field-input.md#custom-input-contract) for numeric and other non-string fields.

Run the application's lint, strict typecheck, unit and UI tests. Add focused cases for each changed behavior: submitted values, conditional fields, empty/null values, external issues, invalid native and imperative submissions, dynamic settings, reset/rebuild, and custom input selection. Test the React version(s) the application supports. Report changed call sites, exact commands and results, unresolved compatibility decisions, and any remaining old spellings with their reason. Completion requires working application behavior, not only a search with no matches.

## Renderer and input feedback conversion

Rename the previous FormProvider props FormLabelRenderer, FormInputRenderer and FormErrorRenderer, and the previous plugin keys FormLabel, FormInput and FormError, to LabelRenderer, InputRenderer and ErrorMessageRenderer, using their dedicated prop types. The previous Form.Error/FormErrorProps names become Form.ErrorMessage/FormErrorMessageProps. Old registration keys are silently ignored at runtime. TypeScript rejects old keys in object literals and JSX props; a plugin object typed elsewhere, such as one from an older plugin package, still compiles and its old keys are ignored. A render without an error does not prove registration worked. registerPlugin failure messages list the plugin’s slots by the new names.

Search application sources for `errors` and `errorVisible` in FieldInput destructuring, member access, Child overrides and presentation payloads. Replace those reads with [useFieldErrors(node)](validation-ux.md#read-one-fields-errors). Their deprecated optional-never declarations reject member access and values, but a bare truthiness check can still compile and read undefined. Verify actual error presentation rather than trusting typecheck alone.

Convert a text-only label renderer into a renderer that owns its label and applies htmlFor/id. Remove wrappers that compensate for the previous Form.Label/Form.Error outer elements. Follow [standalone roots](imperative-and-layout.md#standalone-part-roots) and the [frame contract](field-input.md#bound-parts-and-input-frames), not a pass-through input renderer.

The default group omits an empty em when no message exists, removes the non-required label’s trailing space and marks its required asterisk aria-hidden; a default standalone Form.Label now shows the same asterisk. A selector such as `[data-path="/branch"] em` can now select a descendant's error; scope it to an element whose closest data-path is the intended field. The [migration guide](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/migration-from-0x#renderer-parts) contains before/after conversions.

Custom inputs and plugin renderers follow [control identifiers and author responsibility](field-input.md#control-identifiers-and-author-responsibility): use the supplied id on a focusable control, labelId for a group title, and the scoped id as a native radio group name. The name prop always remains the leaf name; path stays the data pointer.
