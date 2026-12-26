# @canard/schema-form-ajv6-plugin

[![Typescript](https://img.shields.io/badge/typescript-✔-blue.svg)]()
[![Javascript](https://img.shields.io/badge/javascript-✔-yellow.svg)]()
[![React](https://img.shields.io/badge/react-✔-61DAFB.svg)]()
[![AJV](https://img.shields.io/badge/AJV-6.x-orange.svg)]()
[![JSON Schema Form Plugin](https://img.shields.io/badge/JSONSchemaForm-validator-green.svg)]()

---

## Overview

`@canard/schema-form-ajv6-plugin` is a validator plugin for `@canard/schema-form` that provides JSON Schema validation using AJV 6.x.

---

## Notice

⚠️ This plugin uses AJV 6.x. The default instance validates Draft-07; older declared drafts require additional configuration as shown below.

📌 If you need support for newer JSON Schema features (Draft 2019-09, Draft 2020-12), consider using `@canard/schema-form-ajv8-plugin` instead.

💡 This plugin provides a complete JSON Schema validation solution with detailed error reporting and custom validation support.

---

## How to use

```bash
yarn add @canard/schema-form @canard/schema-form-ajv6-plugin
```

```tsx
import { registerPlugin } from '@canard/schema-form';
import { plugin } from '@canard/schema-form-ajv6-plugin';
// Or register with custom AJV instance
import Ajv from 'ajv';

// Option 1: register the validator plugin globally
registerPlugin(plugin);

// Option 2: when using a custom AJV instance (use instead of Option 1)
const customAjv = new Ajv({
  allErrors: true,
  nullable: true,
  verbose: true,
});
plugin.validator.bind(customAjv);
registerPlugin(plugin);
```

---

## Features

### **Plugin Interface**

The plugin implements the `ValidatorPlugin` interface with validation, synchronous guards, and root release:

#### **`bind(instance: Ajv.Ajv)`**

- **Purpose**: Allows you to provide a custom AJV instance with your preferred configuration
- **Usage**: Optional - if not called, a default AJV instance will be created automatically
- **Benefits**: Full control over AJV settings, custom keywords, formats, and validation rules
- **Restriction**: Instances with `coerceTypes`, `useDefaults`, or `removeAdditional` enabled are rejected immediately, before replacing the current binding. The thrown native `ValidatorBindRefusedError` lists the enabled options in `details.options`. Value-modifying custom keywords remain the consumer's responsibility. The next validator or guard compile also rejects if one of those options is enabled after binding.
- **Binding order**: Call `bind` once before the first compile; re-binding after a root is registered is not supported, and in this plugin binding starts a new registry and does not carry roots registered before it.

Callers discriminate the refusal by `group` (`'UNHANDLED_ERROR'`) and `code` (`'UNHANDLED_ERROR.VALIDATOR_BIND_REFUSED'`, the value of `FormErrorCode.ValidatorBindRefused`); core's `isUnhandledError` does not recognize it.

#### **`configure(options: { directGuardCompile?: boolean }): void`**

Self-contained guards compile their original copy subschema directly by default.
Set `directGuardCompile: false` to use the registered root-pointer path for later
compiles; existing predicates are unchanged and omitted options keep their value.
Reference and identifier keys anywhere inside a guard always require the root path;
a root declaring its own `$schema` or a guard containing `$schema` also uses the root pointer.
A compile error that only appears when another part of the root is compiled, such as an
unresolved `$ref`, makes full validation report `VALIDATOR_COMPILE_FAILED`. It also fails
every guard compiled at a root pointer, which is a limitation of that path; a self-contained
guard compiled directly still evaluates, because a guard compile failure belongs to its own
gate only.
Guards compile without AJV's root meta-schema validation (`validateSchema: false`); AJV's root
meta-schema check runs only in the whole-schema compile. Custom keyword meta-schema checks, strict
options and code-generation checks still apply when a guard compiles. A root meta-schema violation
outside the condition, such as `multipleOf: 0` in an unrelated field, fails no guard on either
path; with the default schema validation, full validation reports `VALIDATOR_COMPILE_FAILED`,
while an instance bound with `validateSchema: false` or `'log'` compiles as that option says.
A meta-only violation inside the condition schema itself, such as `minLength: 1.5`, does not fail
the guard; the guard evaluates as the code AJV generates for it.
The guard instance retains the bound dialect, formats and keywords with
`allErrors: false` and `validateSchema: false`. `release(root)` also removes its directly compiled guards.

AJV6 defaults to `$id`; `schemaId: 'id'` or `'auto'` also treats draft-04 `id` as contextual.

#### **`compile(jsonSchema)`**

When AJV reports `false schema`, `dataPath` points to the rejected value and `rejectedKey` is omitted. When AJV reports an offending property name while evaluating `propertyNames`, `dataPath` points to the containing object and `rejectedKey` carries the name.

- **Purpose**: Creates a validator function from the provided JSON Schema
- **Returns**: A validator factory function that can validate data against the schema
- **Features**: Automatic error transformation, detailed validation messages, performance optimization

#### **`compileGuard(root, pointer)`**

- **Purpose**: Compiles a synchronous boolean guard at a schema pointer in the engine-owned copy root, retaining its `$ref` context
- **Call order**: Accepts that copy whether or not `compile` has run. A self-contained guard compiles its subschema without registering the root; only guards that need the root location, such as guards with `$ref` into root definitions, register the root on the guard instance. Whole validation compiles a detached root on a private AJV instance with the current application registrations. To make a schema address available to the application or to another root, register it on the application instance. The plugin enables asynchronous validation on its own root copy. Declare `$async: true` on separately registered resources that require asynchronous validation. Both kinds of guard work before whole-schema compilation.
- **Identity**: Pass the same copy object to `compile`, every `compileGuard`, and `release`; whole-schema validation can be compiled later.
- **Limits**: Asynchronous formats and keywords are unsupported
- A guard compiles synchronously, so an asynchronous format that `$data` selects at run time is not detected when the guard compiles.
- An AJV instance and the validators the plugin builds from it are used within one JavaScript realm; sharing one AJV instance across worker threads is not supported.
- **Refusal**: `compileGuard` throws a native `GuardPointerNotSchemaError` when the pointer does not locate a schema (an object or boolean): a missing location, or a value such as `/type` or `/required`. Callers discriminate it by `group` (`'UNHANDLED_ERROR'`) and `code` (`'GUARD_POINTER_NOT_SCHEMA'`); `details` carries the root's `$id` (or `''`) and the pointer.

Strict options on a bound instance, such as `strictKeywords`, may make some `if` guards fail to compile. When a guard fails at mount, the Form applies neither branch, remains degraded, reports one `GUARD_FAILED` record through `onError`, and raises the error to the host in both development and production. A later write whose guard still fails reports and throws `GUARD_FAILED` again. The plugin does not override the consumer's options, and strict mode is not the plugin default (VALIDATE-003, VALIDATE-005, VALIDATE-033, ERROR-041).

#### **`release(root)`**

- **Purpose**: Releases the plugin's retained resources for that root when the form cache evicts it; schemas registered on your AJV instance are not removed
- **Call order**: Accepts the same engine-owned copy whether or not `compile` has run. Releasing an unregistered root is a no-op.

### **Default Configuration**

When no custom AJV instance is provided, the plugin uses these default settings:

```typescript
const defaultSettings: Ajv.Options = {
  allErrors: true, // Collect all validation errors, not just the first one
  nullable: true, // Enable `nullable` keyword (= `type:[{type}, 'null']`)
  verbose: true, // Include schema and data information in errors
  format: false, // Disable format validation (can be enabled if needed)
  multipleOfPrecision: 9,
};
```

### **Validator Factory**

The `createValidatorFactory` function provides:

- **Error Standardization**: Converts AJV errors to a consistent format
- **Performance Optimization**: Reuses the compiled validator for the same root object while the root and the instance's options, formats, keywords and registered schemas are unchanged
- **Detailed Error Messages**: Rich error information for better user experience
- **Type Safety**: Full TypeScript support with proper type inference

`createValidatorFactory` throws `ValidatorBindRefusedError` when the AJV instance is configured to coerce values, apply defaults, or remove additional properties. Compiling a new validator also refuses those options if enabled after factory creation. An explicit key selects an application registration and compiles it privately using the current application configuration. A custom constructor must leave the private compiler free of bootstrap schemas. Register application schemas with `addSchema` after constructing the application instance.

`createValidator(ajv)` returns a per-instance `{ compile, compileGuard }` object for a Form's `validatorFactory`: create it once outside render (`const validator = createValidator(customAjv);` then `<Form validatorFactory={validator} />`), because a new object makes the Form rebuild its tree; several validators may share one AJV instance, which must not modify values (`coerceTypes`, `useDefaults`, `removeAdditional` off).

---

## Custom AJV instance and custom keywords

Give a Form your own AJV instance with `createValidator(ajv)`. Create the instance and the validator once at module scope, because a new validator object makes the Form rebuild its tree.

```tsx
import { Form, type JSONSchema } from '@canard/schema-form';
import { createValidator } from '@canard/schema-form-ajv6-plugin';
import Ajv from 'ajv';

const ajv = new Ajv();
ajv.addKeyword('isEven', {
  validate: (schema: boolean, data: unknown) =>
    typeof data === 'number' && (data % 2 === 0) === schema,
});
const validator = createValidator(ajv);

const schema = {
  type: 'object',
  properties: { n: { type: 'number' } },
  if: { type: 'object', properties: { n: { isEven: true } }, required: ['n'] },
  then: { properties: { evenField: { type: 'string' } } },
  else: { properties: { oddField: { type: 'string' } } },
} satisfies JSONSchema;

export const EvenOddForm = () => (
  <Form jsonSchema={schema} defaultValue={{ n: 2 }} validatorFactory={validator} />
);
```

To use the instance for every Form instead, bind it to the plugin and register the plugin:

```ts
import { registerPlugin } from '@canard/schema-form';
import { plugin } from '@canard/schema-form-ajv6-plugin';

plugin.validator.bind(ajv);
registerPlugin(plugin);
```

The plugin validates and evaluates `if` conditions on private copies of the instance. Keywords and formats you add to the instance before the next compile apply to both, including a format added after `createValidator(ajv)` but before the Form mounts. In the form above, `evenField` exists while `n` is 2, and `oddField` replaces it when `n` becomes 3.

### Choosing a `oneOf` or `anyOf` branch

A branch is chosen in one of three ways:

1. `controls.active` on the branch.
2. `controls.discriminator` on the object, with `const` or `enum` tags in each branch.
3. An `if` on the branch with `else: false`. The validator decides the `if`, so a custom keyword can choose the branch:

```ts
const schema = {
  type: 'object',
  properties: { n: { type: 'number' } },
  oneOf: [
    {
      if: { type: 'object', properties: { n: { isEven: true } }, required: ['n'] },
      then: { properties: { evenField: { type: 'string' } } },
      else: false,
    },
    {
      if: { type: 'object', properties: { n: { isEven: false } }, required: ['n'] },
      then: { properties: { oddField: { type: 'string' } } },
      else: false,
    },
  ],
} satisfies JSONSchema;
```

A branch with none of the three is always part of the form. A keyword written directly in such a branch takes part in validation but does not choose the branch: when each branch only carries `n: { isEven: … }` beside its own field, both `evenField` and `oddField` stay in the form. See [composition and conditional gates](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/schema-reference#composition) for `controls.active` and the discriminator.

### Limits

- A condition AJV cannot compile fails its guard, for example on an instance with `strictKeywords: true` that lacks a keyword the condition uses. When the guard fails at mount, neither branch applies and the Form remains degraded. In both development and production, `onError` receives one `GUARD_FAILED` record (`FormErrorCode.GuardFailed`) and the host receives the error. A later write whose guard still fails keeps its value and reports and throws the error again. Add every keyword before the Form compiles; without `strictKeywords`, AJV 6 ignores unknown keywords.
- Guards are synchronous: a condition that uses an asynchronous keyword (`async: true`) fails to compile (`async keyword in sync schema`).
- A guard receives only the value of the object that holds the `if`; a keyword that reads parent or root data, and `$data`, see only that value.
- The plugin refuses an instance with `coerceTypes`, `useDefaults` or `removeAdditional` enabled. It does not refuse a keyword declared with `modifying: true`; keeping such a keyword from changing the form's values is your responsibility.

---

## Decimal multiples

The plugin's default validation uses AJV's `multipleOfPrecision: 9`. It accepts decimal multiples such as `19.99` for `multipleOf: 0.01` and rejects `19.995` for the same divisor. The `1e-9` tolerance on the quotient can accept extremely close nonmultiples. Exact decimal multiples are supported for finite values with `Math.abs(value / multipleOf) <= 1e6` and a finite divisor of at least `2.2250738585072014e-308`. The default validator rejects a zero divisor when it compiles the schema. A supplied AJV instance retains its own precision and schema-validation options.

In AJV 6.12.6, a synchronous guard can accept numbers for an invalid `multipleOf: 0` condition. Guards compile with meta-schema validation disabled, and AJV's precision check compares a `NaN` difference for a zero divisor. Whole-schema compilation still rejects it.

## Compatibility

`@canard/schema-form-ajv6-plugin` is built with ECMAScript 2020 (ES2020) syntax and supports AJV 6.x.

**Supported environments:**

- Node.js 14.17.0 or later
- Modern browsers (Chrome 91+, Firefox 90+, Safari 14+)
- AJV 6.0.0 or later

**For legacy environment support:**
Please use a transpiler like Babel to transform the code for your target environment.

**Dependency requirements:**

- @canard/schema-form (peer dependency)
- ajv ^6.0.0

**JSON Schema Support:**

- Draft-07 with the default instance.
- Draft-06 after registering its meta-schema on a bound instance.
- Draft-04 is not configured by default; it additionally requires the Draft-04 meta-schema and an appropriate `schemaId` option on the bound AJV 6 instance.

---

## Migration Guide

### From Manual AJV Usage

```typescript
// After (with plugin)
import { registerPlugin } from '@canard/schema-form';
import { plugin } from '@canard/schema-form-ajv6-plugin';

registerPlugin(plugin);
// <Form> now validates through the registered plugin
```

### To AJV 8.x

If you need to upgrade to AJV 8.x for newer JSON Schema features:

```bash
yarn remove @canard/schema-form-ajv6-plugin
yarn add @canard/schema-form-ajv8-plugin
```

```typescript
// Update import
import { plugin } from '@canard/schema-form-ajv8-plugin';
```

---

## License

This repository is licensed under the MIT License. Please refer to the [`LICENSE`](../../../LICENSE) file for details.

---

## Contact

For inquiries or suggestions related to the project, please create an issue on the [GitHub repository](https://github.com/vincent-kk/albatrion).

### Enabling a declared Draft-06 schema

The default instance does not register the Draft-06 meta-schema. Bind a compatible instance before compiling the schema:

```typescript
import Ajv from 'ajv';
import draft06 from 'ajv/lib/refs/json-schema-draft-06.json';
import { createValidator } from '@canard/schema-form-ajv6-plugin';

const ajv = new Ajv({ allErrors: true, nullable: true, format: false });
ajv.addMetaSchema(draft06);
const validator = createValidator(ajv);
const validate = validator.compile({
  $schema: 'http://json-schema.org/draft-06/schema#',
  type: 'number',
  exclusiveMaximum: 5,
});
await validate(5); // Reports exclusiveMaximum.
```
