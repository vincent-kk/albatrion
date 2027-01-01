---
name: schema-form-skill
description: 'Expert knowledge base for @canard/schema-form. Triggers on migration from 0.x, FieldInput, controls (controls.active/visible/readOnly/derived/watch/resetInteraction), conditional schemas (oneOf/anyOf/allOf/if-then-else), JSONPointer (.., ., *, @), FormHandle, ErrorVisibility, virtual schemas, plugins (AJV/Antd/MUI), validation, state, inject, arrays, array output filters (omitTrailingEmpty/omitEmpty/outputValue), virtualization, context, events, troubleshooting.'
---

# Schema Form Expert

Knowledge base for `@canard/schema-form`. Answer questions, show usage examples, and diagnose issues by routing to the right knowledge file. For exact API shapes (props, interfaces, enums), read the installed package's `dist/index.d.ts` and the API reference linked below — do not guess symbol names from memory; this skill documents behavior the types cannot show.

## How to Use This Skill

1. Match the question's topic in the router below and load that knowledge file (plus related ones it references).
2. Answer with a concept explanation, one minimal TSX example that compiles against the public API, and the reference used.
3. Quote only the smallest relevant snippet — cite files instead of inlining them.

## Topic Router

| Topic keywords                                                                                                                                                                                                                | Knowledge file                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| migration, upgrade from 0.x, renamed APIs                                                                                                                                                                                     | `knowledge/migration-from-0x.md`     |
| `controls`, `watch`, `active`, `visible`, `readOnly`, `disabled`, `resetInteraction`, `derived`, `discriminator`, expression syntax, `oneOf`, `anyOf`, `allOf`, `if/then/else`, conditional fields, `context`, `@` references | `knowledge/expressions.md`           |
| `ArrayNode`, `push`, `remove`, `clear`, `minItems`, `maxItems`, `prefixItems`, tuple, `terminal`, strategy, `omitTrailingEmpty`, `omitEmpty`, `outputValue`, performance, slow, large forms, `virtualization`, live options        | `knowledge/arrays-and-scale.md`      |
| `useFieldErrors`, `validate`, `ValidationMode`, `ErrorVisibility`, `errorVisibility`, `errors`, `setExternalErrors`, `clearExternalErrors`                                                                                                      | `knowledge/validation-ux.md`         |
| `formatError`, `errorMessages`, locale messages, `useChildFieldErrors`, section errors                                                                                                                                        | `knowledge/error-feedback.md`        |
| `onStateChange`, `getState`, `setState`, `clearState`, `isDivergent`, unsaved changes, restore interaction                                                                                                                    | `knowledge/interaction-state.md`     |
| `onError`, record origin, compile/run failure, recovery, hidden-form diagnostics                                                                                                                                              | `knowledge/validation-failures.md`   |
| `FormHandle`, `getValue`, `setValue`, `reset`, `submit`, `focus`, `getAttachedFilesMap`, `Form.Render`, `Form.Input`, `Form.Label`, `Form.ErrorMessage`, custom layout                                                                             | `knowledge/imperative-and-layout.md` |
| `FieldInput`, bound `Label` / `Input` / `ErrorMessage`, `InputRenderer`, `unwrapped`, `fieldInputDefinitions`, `fieldInputMap`, `ChildFields`                                                                                                                              | `knowledge/field-input.md`           |
| JSONPointer paths, `..`, `.`, `*`, `~0`/`~1` escaping, `find`, `findNodes`                                                                                                                                                    | `knowledge/jsonpointer.md`           |
| `LabelRenderer`, `ErrorMessageRenderer`, `registerPlugin`, plugin development, AJV, Antd, MUI, custom validator                                                                                                                                                        | `knowledge/plugin-system.md`         |
| `inject`, value propagation, auto-populate, circular injection                                                                                                                                                                | `knowledge/inject.md`                |
| accepted values, `misfit`, wrong-type data, scalar conversions, appearance defaults, protected load data | `knowledge/value-acceptance.md` |
| nullable object/array, `type: [..., 'null']`, `null` vs `{}`/`[]`, `setValue(null)`, null turns into an object, child fields absent                                                                   | `knowledge/nullable-branch-nodes.md` |
| `virtual`, `VirtualNode`, field grouping, date range                                                                                                                                                                          | `knowledge/virtual-schema.md`        |
| `FieldNodeEventType`, `subscribe`, `revision`, batching, `RequestRemount`, stale reads                                                                                                                                        | `knowledge/event-system.md`          |
| errors, not working, bug, debug, unexpected behavior, testing                                                                                                                                                                 | `knowledge/troubleshooting.md`       |

## Architecture Cheat Sheet

### Node System

- Scalars are terminal and virtual groups are branches. Objects, arrays and unions with container routes can switch between child fields and one whole-value input as gates select declarations. Recheck a held node with `isBranchNode` after a write. See [strategy and value transfer](knowledge/arrays-and-scale.md#terminal-vs-branch-strategy).
- The JSON Schema is the contract; the node tree derives from it; the UI is a projection of the node tree.

### FieldInput Resolution Priority (highest → lowest)

1. `presentation.FieldInput` set directly on a schema node
2. `fieldInputMap` path mapping
3. `Form`-level `fieldInputDefinitions`
4. `FormProvider`-level `fieldInputDefinitions`
5. Plugin-provided `fieldInputDefinitions`

### JSONPointer Extensions by Context

| Syntax             | controls expressions | `node.find()`                        | `fieldInputMap` |
| ------------------ | -------------------- | ------------------------------------ | --------------- |
| Absolute `/a/b`    | ✓                    | ✓                                    | ✓               |
| Relative `..`, `.` | ✓                    | ✓                                    | ✗               |
| Wildcard `*`       | ✗                    | ✓ (first match; `findNodes` for all) | ✓               |
| Pattern starting `^` | — | — | `RegExp.test` on escaped path |
| Context `@`        | ✓                    | ✗ (`null`; `findNodes` gives `[]`)   | ✗               |

### Controls

Keys of the `controls` object (closed list, no aliases; an unknown key throws a schema error (recognized by `isJSONSchemaError`) with code `UNKNOWN_GROUP_KEY` when the blueprint is built): `active` | `visible` | `readOnly` | `disabled` | `default` | `derived` | `unsetValue` | `resetInteraction` | `fields` | `inject` | `discriminator` | `watch` (array of paths). A fragment (`oneOf`/`anyOf`/`allOf` branch, `then`, `else`) takes every key. Inside `controls.fields[].controls`, only the first eight are allowed; the other four throw.

A fragment's `active` selects it. Its other controls govern the field containing the fragment even when it declares children: the last applied fragment with `inject` or `watch` supplies the field's one handler or watch list, and `discriminator` selects among the branches written in the same fragment. A lock on it leaves the children editable. Put child controls in `properties.x.controls` and row controls in the fragment's `items.controls`, with one more `../` in each relative path. Within a fragment, `controls.default` wins over `default`.

**active vs visible** — `active: false` removes the value from form data; `visible: false` hides UI but keeps the value. Full decision table: `knowledge/expressions.md`.

### Options

`options` accepts custom keys without an error or warning; a FieldInput or plugin can read them through `node.jsonSchema.options`. Only plain objects supply engine options. Reserved values in controls, options and presentation receive shallow type checks at blueprint load; use the [reserved-key table](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/schema-reference#authoring-groups) for accepted forms and `INVALID_CONTROL_SHAPE` diagnostics. Existing virtual and control scope checks still apply. Use TypeScript completion for option names and prefer `presentation.FieldInputProps` for input payload because it is forwarded to the input. New reserved option names are contract changes because they may collide with custom keys.

### ValidationMode

`ValidationMode.None | OnChange | OnRequest` — bit flags, combinable: `OnChange | OnRequest`.

### Available Plugins

Validators: `@canard/schema-form-ajv8-plugin`, `-ajv7-`, `-ajv6-`. UI: `@canard/schema-form-antd5-plugin`, `-antd6-`, `-antd-mobile-`, `-mui-`. Follow the [registration and conflict rules](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/quick-start#registration-rules).

## Reference Map

| Resource                   | Path                                                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consumer guide             | [English](https://vincent-kk.github.io/albatrion/docs/canard/schema-form) / [Korean](https://vincent-kk.github.io/albatrion/ko/docs/canard/schema-form) |
| API behavior               | [API reference](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/api-reference)                                                           |
| API shapes (authoritative) | `dist/index.d.ts`                                                                                                                                       |
| Storybook examples         | `stories/*.stories.tsx` (repository)                                                                                                                    |

`controls.discriminator` requires an object or nullable-object host (`type: 'object'`, `['object', 'null']`, or `['null', 'object']`) with `oneOf` or `anyOf`; other host types are TypeScript errors.

For runtime classification, read [the discriminator rules](knowledge/expressions.md#discriminator): union-less declarations and known non-object hosts warn and ignore the key; host-declared tag unions and independent keys per declaration are allowed. Two branches of one `oneOf`, or of one `anyOf`, that share a tag are an error, also under conditions that exclude each other. Mismatch errors have the reasons missing, kind, overlap and empty (no value fits the tag of a branch). Branches whose tag the host type excludes warn without lifting their tag declarations. Discriminator diagnostics use `{ propertyName, reason }`, without values; terminal objects keep mismatch errors and omit unreachable warnings.

Custom inputs, labels, renderers and plugins follow [control identifiers and author responsibility](knowledge/field-input.md#control-identifiers-and-author-responsibility): use the supplied id on the focusable control, labelId on group titles, and the scoped id as the native radio name. The name prop always remains the leaf name; keep path for data lookup.
