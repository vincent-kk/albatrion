# @canard/schema-form-antd6-plugin

[![Typescript](https://img.shields.io/badge/typescript-✔-blue.svg)]()
[![Javascript](https://img.shields.io/badge/javascript-✔-yellow.svg)]()
[![React](https://img.shields.io/badge/react-✔-61DAFB.svg)]()
[![Ant Design v6](https://img.shields.io/badge/antd-v6-blue.svg)]()
[![JSON Schema Form Plugin](https://img.shields.io/badge/JSONSchemaForm-plugin-pink.svg)]()

---

## About This Package

`@canard/schema-form-antd6-plugin` is the Ant Design **v6** version of the schema-form plugin.

If you're using Ant Design v5, please use [`@canard/schema-form-antd5-plugin`](../schema-form-antd5-plugin) instead.

---

## Overview

`@canard/schema-form-antd6-plugin` is a plugin for `@canard/schema-form` that provides Ant Design v6 components.

FieldRenderer composes the bound Label, Input, and ErrorMessage parts. LabelRenderer and ErrorMessageRenderer own their root elements and register as LabelRenderer and ErrorMessageRenderer. The plugin does not register an input frame.

---

## Requirements

- **@canard/schema-form**: 1.x (`^1.0.0`)
- **React** and **React DOM**: 18 or 19 (`>=18 <20`)
- **Ant Design**: 6.x (`^6.0.0`)
- **dayjs**: 1.x (`^1.0.0`)

---

## Notice

⚠️ This plugin provides pre-implemented core components commonly needed when using `@canard/schema-form` in Ant Design environments.

📌 As the plugin's purpose is to enhance development convenience, it does not include every possible component.

💡 If you need FieldInput components not included in this plugin, you can freely implement them following the official `@canard/schema-form` guidelines.

---

## How to use

```bash
yarn add @canard/schema-form @canard/schema-form-antd6-plugin
```

```tsx
import { registerPlugin } from '@canard/schema-form';
import { plugin } from '@canard/schema-form-antd6-plugin';

// Plugin will be registered globally
registerPlugin(plugin);
```

---

## Migrating from antd5-plugin

If you're migrating from `@canard/schema-form-antd5-plugin`:

```bash
# Remove old package
yarn remove @canard/schema-form-antd5-plugin

# Install new package
yarn add @canard/schema-form-antd6-plugin
```

Update your imports:

```diff
- import { plugin } from '@canard/schema-form-antd5-plugin';
+ import { plugin } from '@canard/schema-form-antd6-plugin';
```

---

## Supported Components

This plugin provides the following Ant Design v6 components:

### **[`FieldInputBooleanSwitch.tsx`](./src/fieldInputs/FieldInputBooleanSwitch.tsx)**

- **Role**: Display boolean type data as a Switch component
- **Applied when**: `type` is `"boolean"` and `inputType` is `"switch"`
- **Additional features**: Support for custom labels for `checked`/`unchecked` states, adjustable switch size

### **[`FieldInputStringCheckbox.tsx`](./src/fieldInputs/FieldInputStringCheckbox.tsx)**

- **Role**: Display string arrays as checkbox groups
- **Applied when**: `type` is `"array"`, `inputType` is `"checkbox"`, `items.type` is `"string"`, and `enum` values exist
- **Additional features**: Support for custom labels for each checkbox option

The group shows choices for readable items. An unread string item whose position survives output trimming is `undefined` in the form output, which JSON writes as `null`.

### **[`FieldInputStringSwitch.tsx`](./src/fieldInputs/FieldInputStringSwitch.tsx)**

- **Role**: Toggle between two string values using a Switch
- **Applied when**: `type` is `"string"`, `inputType` is `"switch"`, and the `enum` array has exactly 2 values
- **Additional features**: Support for custom labels per switch state, adjustable switch size

### **[`FieldInputUri.tsx`](./src/fieldInputs/FieldInputUri.tsx)**

- **Role**: Special input field for URI entry (with protocol dropdown)
- **Applied when**: `type` is `"string"` and `format` or `inputType` is `"uri"`
- **Additional features**: Protocol selection dropdown, default protocol list support (http, https, ftp, mailto, tel), custom protocol list via `presentation.FieldInputProps.protocols`; a value whose scheme is not in the list keeps that scheme, which the dropdown adds as an extra option

#### URI scheme preservation

URI scheme parsing follows RFC 3986 section 3.1: every syntactically valid scheme prefix is preserved with its original case and delimiter (`:` or `://`), including unlisted schemes, `localhost:3000`, and `a:b`. Values without a scheme keep no scheme. Mounting, external writes, reset, and Activity visibility changes never rewrite stored values, including stored scheme-only strings. While the address is non-empty, changing either displayed part preserves the other. Clearing the address or choosing only a scheme with an empty address publishes `undefined`; the chosen scheme stays local so typing resumes with that choice. External writes and reset display the stored scheme, or retain the last user choice when the value is undefined. Bare configured `http`, `https`, and `ftp` use `://`; other bare schemes use `:`. An explicitly configured delimiter is preserved.

### **[`FieldInputMonth.tsx`](./src/fieldInputs/FieldInputMonth.tsx)**

- **Role**: DatePicker for month selection (month mode)
- **Applied when**: `type` is `"string"` and `format` is `"month"`
- **Additional features**: `presentation.FieldInputProps.minimum` and `maximum` (YYYY-MM) limit the selectable months, YYYY-MM format

### **[`FieldInputDate.tsx`](./src/fieldInputs/FieldInputDate.tsx)**

- **Role**: DatePicker for date selection
- **Applied when**: `type` is `"string"` and `format` is `"date"`
- **Additional features**: `presentation.FieldInputProps.minimum` and `maximum` (YYYY-MM-DD) limit the selectable dates, YYYY-MM-DD format

### **[`FieldInputTime.tsx`](./src/fieldInputs/FieldInputTime.tsx)**

- **Role**: TimePicker for time selection
- **Applied when**: `type` is `"string"` and `format` is `"time"`
- **Additional features**: Time stored in HH:mm:00Z format. Time values carry an offset; the picker shows them in the viewer's time zone and stores an edit as the viewer's local time with its offset, for example `21:30:00+09:00`.

### **[`FieldInputMonthRange.tsx`](./src/fieldInputs/FieldInputMonthRange.tsx)**

- **Role**: DatePicker RangePicker for month range selection (month mode)
- **Applied when**: `type` is `"array"`, `format` is `"month-range"` or `inputType` is `"monthRange"`, and `items.type` is `"string"`
- **Additional features**: `presentation.FieldInputProps.minimum` and `maximum` (YYYY-MM) limit the selectable months, returns array in [start month, end month] format

### **[`FieldInputDateRange.tsx`](./src/fieldInputs/FieldInputDateRange.tsx)**

- **Role**: DatePicker RangePicker for date range selection
- **Applied when**: `type` is `"array"`, `format` is `"date-range"` or `inputType` is `"dateRange"`, and `items.type` is `"string"`
- **Additional features**: `presentation.FieldInputProps.minimum` and `maximum` (YYYY-MM-DD) limit the selectable dates, returns array in [start date, end date] format

### **[`FieldInputTimeRange.tsx`](./src/fieldInputs/FieldInputTimeRange.tsx)**

- **Role**: DatePicker RangePicker for time range selection (time mode)
- **Applied when**: `type` is `"array"`, `format` is `"time-range"` or `inputType` is `"timeRange"`, and `items.type` is `"string"`
- **Additional features**: `presentation.FieldInputProps.minimum` and `maximum` (HH:mm:00Z) limit the selectable times, returns array in [start time, end time] format. The limits are compared in the viewer's local time zone after their offset is applied; when the converted `minimum` is later than `maximum`, the selectable range runs from `minimum` past midnight to `maximum`.

### **[`FieldInputRadioGroup.tsx`](./src/fieldInputs/FieldInputRadioGroup.tsx)**

- **Role**: Display single selection of string or number as radio group
- **Applied when**: `type` is `"string"`, `"number"`, or `"integer"`, `inputType` is `"radio"` or `"radiogroup"`, and `enum` values exist
- **Additional features**: Support for custom labels for radio options, adjustable radio group size

### **[`FieldInputStringEnum.tsx`](./src/fieldInputs/FieldInputStringEnum.tsx)**

- **Role**: Display string or string array selection as Select dropdown
- **Applied when**:
  - `type` is `"string"` and `enum` values exist
  - or `type` is `"array"`, `items.type` is `"string"`, and `items.enum` values exist
- **Additional features**: Automatic single/multiple selection detection, support for custom labels per option

Multiple Select matches the displayed label and the original enum value, ignoring case and canonical Unicode spelling. For example, an NFD query matches an NFC label.

Multiple Select shows an unread string-array item as a `null` tag, which stands for the position the form output leaves `undefined`. Changing the selection emits the displayed array and replaces the unread source at that position with `null`.

### **[`FieldInputArray.tsx`](./src/fieldInputs/FieldInputArray.tsx)**

- **Role**: Display array data as a list with dynamic add/remove capabilities
- **Applied when**: `type` is `"array"`
- **Additional features**: Add/Remove buttons with Ant Design icons, add/remove buttons hidden in read-only mode

### **[`FieldInputSlider.tsx`](./src/fieldInputs/FieldInputSlider.tsx)**

- **Role**: Input numeric values using a slider
- **Applied when**: `type` is `"number"` or `"integer"` and `inputType` is `"slider"`
- **Additional features**: Support for `minimum`, `maximum`, `multipleOf` schema properties; `presentation.FieldInputProps.lazy: false` publishes on every move instead of on release

With `presentation.FieldInputProps.lazy` omitted or set to `true`, keyboard selection stores when you release a movement key. Pointer selection stores on release. Set `lazy: false` to store each change during movement.

An unset Slider leaves the form value unset until interaction. Its accessibility tree exposes the initial thumb position, such as `0` on the default range. To omit that number, register a custom `FieldInput` through `fieldInputDefinitions`.

For very small `multipleOf` values, pointer commits do not guarantee an exact schema grid point. With bounds of `1e-7` to `9e-7` and `multipleOf: 1e-7`, clicking the midpoint can store `9e-7` instead of `5e-7` in Ant Design 6.2.2. If your form needs an exact decimal grid, register a custom `FieldInput` through `fieldInputDefinitions`.

### **[`FieldInputTextarea.tsx`](./src/fieldInputs/FieldInputTextarea.tsx)**

- **Role**: Text area for multiline text input
- **Applied when**: `type` is `"string"` and `format` or `inputType` is `"textarea"`
- **Additional features**: Set `minRows` and `maxRows` in `presentation.FieldInputProps` to control automatic resizing. The schema-level extensions supply defaults

### **[`FieldInputString.tsx`](./src/fieldInputs/FieldInputString.tsx)**

- **Role**: Default string input field
- **Applied when**: `type` is `"string"` (fallback when other conditions don't match)
- **Additional features**: Operates as password input field when `format` is `"password"`, adjustable input field size. Password fields use Ant Design's `Input.Password`, which shows the library's visibility-toggle (eye) button.

### **[`FieldInputNumber.tsx`](./src/fieldInputs/FieldInputNumber.tsx)**

- **Role**: InputNumber component for numeric input
- **Applied when**: `type` is `"number"` or `"integer"` (fallback when other conditions don't match)
- **Additional features**: Support for `minimum`, `maximum`, `multipleOf` schema properties, support for custom formatter/parser

### **[`FieldInputBoolean.tsx`](./src/fieldInputs/FieldInputBoolean.tsx)**

- **Role**: Display boolean values as checkboxes
- **Applied when**: `type` is `"boolean"` (fallback when other conditions don't match)
- **Additional features**: `null` and any other non-boolean value show the `indeterminate` state; an unset (`undefined`) value shows an unchecked box

---

## Input Settings

Per-input settings such as `protocols`, `lazy`, `minimum` and `maximum` above go in `presentation.FieldInputProps`; the form spreads that object into the input's props.

```ts
const jsonSchema = {
  type: 'object',
  properties: {
    homepage: {
      type: 'string',
      format: 'uri',
      presentation: { FieldInputProps: { protocols: ['https'] } },
    },
  },
};
```

Input settings, including textarea `minRows` and `maxRows`, belong in `presentation.FieldInputProps`, which is forwarded to the input; schema-level `minRows` and `maxRows` only supply textarea defaults. Custom `options` keys are accepted without errors or warnings, but these built-in inputs do not read their settings from that group.

## Component Priority

Component selection is determined by the following priority order:

1. **In-line component**: Component specified as `FieldInput` property in the schema
2. **FieldInputMap**: Component explicitly mapped to a path
3. **FieldInputDefinition**: Automatic selection through each component's `test` condition
4. **Provider FieldInputDefinition**: Component definitions provided by parent Provider
5. **Plugin**: Components from registered plugins (including this plugin)
6. **Fallback**: Default fallback components

Within the same priority level, earlier items in the array take precedence. Components in this plugin are defined in the following order:
`FieldInputBooleanSwitch` → `FieldInputStringCheckbox` → `FieldInputStringSwitch` → `FieldInputUri` → `FieldInputMonth` → `FieldInputDate` → `FieldInputTime` → `FieldInputMonthRange` → `FieldInputDateRange` → `FieldInputTimeRange` → `FieldInputRadioGroup` → `FieldInputStringEnum` → `FieldInputArray` → `FieldInputSlider` → `FieldInputTextarea` → `FieldInputString` → `FieldInputNumber` → `FieldInputBoolean`

---

## Compatibility

`@canard/schema-form-antd6-plugin` is built with ECMAScript 2020 (ES2020) syntax.

If you're using a JavaScript environment that doesn't support ES2020, you'll need to include this package in your transpilation process.

**Supported environments:**

- Node.js 14.17.0 or later
- Modern browsers (Chrome 91+, Firefox 90+, Safari 14+)
- React 18 or 19 (`>=18 <20`)

**For legacy environment support:**
Please use a transpiler like Babel to transform the code for your target environment.

**Duplicate copies:** The plugin lists Ant Design and dayjs as both dependencies and peer dependencies, so depending on how the package manager places packages, the application can still load a separate copy of a supported version. Deduplicate it so the plugin shares the host's theme and ConfigProvider.

---

## Ant Design v6 Notes

This plugin is built for Ant Design v6, which includes the following changes from v5:

- CSS Variables are enabled by default
- React 18+ is required
- `@ant-design/icons` v6 is required (not compatible with antd v5)

For more information about Ant Design v6 changes, see the [official migration guide](https://ant.design/docs/react/migration-v6/).

---

## License

This repository is licensed under the MIT License. Please refer to the [`LICENSE`](./LICENSE) file for details.

---

## Scoped control identifiers

Element ids are scoped to each Form and unique across Forms and contain no whitespace. Treat their spelling as opaque: never append to, decode, or parse an id. `path` remains the JSON Pointer used for form data. Custom inputs put `inputId` on their primary control and use `getInputId(key)` for additional elements; the key is required, and numeric and string keys with the same spelling identify the same element. Use a distinct key for each option, range endpoint, thumb, protocol selector, or input-owned label. A field title uses `labelId`, referenced through `aria-labelledby`. Custom renderers receive `inputId` and `labelId` for the same field. Single-control labels target `inputId`. `name` retains the leaf name; native radio names use `inputId` so fields and Forms remain independent.

```tsx
const Input = ({ inputId, name }: FieldInputProps<string>) => (
  <input id={inputId} name={name} />
);
```

Field titles connect through the id and ARIA props supported by the UI library.

For a composite custom input, consume `labelId` and `getInputId` explicitly rather than spreading them into DOM props. A getter is stable until the field scope or path changes. Never derive ids from the leaf name or from `path`.

Scope selectors to the intended Form, such as `formElement.querySelector('[data-path="/email"] input')`, or connect labels using the control's supplied id. Form API values retain the schema shape.

## Contact

For inquiries or suggestions related to the project, please create an issue.

### Switch values and state labels

For a string switch, `enum[0]` is the checked (on) value and `enum[1]` is the unchecked (off) value.

A boolean switch accepts `presentation.FieldInputProps.alias` with optional `checked` and `unchecked` ReactNode labels. Labels come from `context.checkboxLabels` when it is set (the whole object replaces `alias`), otherwise from `alias`; with neither, no state labels are shown. The current state label does not replace the field name.

### Sliders

A read-only Slider displays an in-range decimal as stored for a `number` schema without `multipleOf`. An `integer` schema displays a grid point and keeps the stored value. The scoped Slider ID identifies the root. The library does not expose a thumb ID prop. Use `form.focus(path)` to reach an editable thumb.

The UI library determines the slider’s unset display, stops, and keyboard behavior. With a very small step, such as `multipleOf: 1e-7` on a range of `0` to `1e-6`, the thumb, tooltip and `aria-valuenow` can show a neighboring stop or a range end while the stored value stays exact.
