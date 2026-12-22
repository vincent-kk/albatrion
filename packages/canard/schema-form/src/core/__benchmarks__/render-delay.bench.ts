import { bench, describe } from 'vitest';

import { clone } from '@winglet/common-utils/object';

import type { JSONSchema } from '@/schema-form/types';

import {
  ValidationMode,
  nodeFromJSONSchema,
} from '../../../benchmarks/distEngine/nodeFromJSONSchema';

/**
 * Initial render-delay regression guard.
 *
 * Purpose: detect render-delay regressions BETWEEN VERSIONS, not to freeze a
 * single measurement. Run on the baseline version, then on the new version, and
 * diff the two:
 *
 *   git checkout <recent-version> && yarn bench:baseline   # snapshot the baseline
 *   git checkout <new-version>    && yarn bench:compare     # diff against baseline
 *
 * "Render delay" here is the node-tree mount through the internal nodeFromJSONSchema helper, without
 * React or JSDOM. React Profiler measurements live in benchmark-form.
 *
 * Two layers are tracked so a regression points at its cause:
 *   [mount] full node-tree construction (the headline render delay)
 *           - validation off: pure tree build
 *           - validation on : mode flag only; neither lane supplies a validator
 *   [guard] historical standalone clone controls, not new-engine cost
 *
 * Sizes span the realistic range (5 → 150 terminals) so a regression that only
 * shows up on large schemas is still caught.
 */

const VALIDATION_MODE = ValidationMode.OnChange | ValidationMode.OnRequest;
const noop = () => {};

// --- small: 5 flat terminals -------------------------------------------------
const smallSchema: JSONSchema = {
  type: 'object',
  properties: {
    a: { type: 'string', default: 'A' },
    b: { type: 'number', default: 1 },
    c: { type: 'boolean', default: true },
    d: { type: 'string', default: 'D' },
    e: { type: 'number', default: 2 },
  },
};
const smallDefault = { a: 'A', b: 1, c: true, d: 'D', e: 2 };

// --- medium: nested, 25 terminals across 5 sub-objects -----------------------
const buildMediumSchema = (): { schema: JSONSchema; value: object } => {
  const properties: Record<string, JSONSchema> = {};
  const value: Record<string, any> = {};
  for (let index = 0; index < 5; index++) {
    const group: Record<string, JSONSchema> = {};
    const groupValue: Record<string, any> = {};
    for (let innerIndex = 0; innerIndex < 5; innerIndex++) {
      group[`field${innerIndex}`] = { type: 'string', default: `g${index}f${innerIndex}` };
      groupValue[`field${innerIndex}`] = `g${index}f${innerIndex}`;
    }
    properties[`group${index}`] = { type: 'object', properties: group };
    value[`group${index}`] = groupValue;
  }
  return { schema: { type: 'object', properties }, value };
};

// --- large: 150 terminals, mixed types, 2 levels deep ------------------------
const buildLargeSchema = (): { schema: JSONSchema; value: object } => {
  const properties: Record<string, JSONSchema> = {};
  const value: Record<string, any> = {};
  for (let index = 0; index < 15; index++) {
    const section: Record<string, JSONSchema> = {};
    const sectionValue: Record<string, any> = {};
    for (let innerIndex = 0; innerIndex < 10; innerIndex++) {
      const remainder = innerIndex % 3;
      if (remainder === 0) {
        section[`field${innerIndex}`] = {
          type: 'string',
          default: `s${index}f${innerIndex}`,
          minLength: 1,
        };
        sectionValue[`field${innerIndex}`] = `s${index}f${innerIndex}`;
      } else if (remainder === 1) {
        section[`field${innerIndex}`] = { type: 'number', default: innerIndex, minimum: 0 };
        sectionValue[`field${innerIndex}`] = innerIndex;
      } else {
        section[`field${innerIndex}`] = { type: 'boolean', default: innerIndex % 2 === 0 };
        sectionValue[`field${innerIndex}`] = innerIndex % 2 === 0;
      }
    }
    properties[`section${index}`] = { type: 'object', properties: section };
    value[`section${index}`] = sectionValue;
  }
  return { schema: { type: 'object', properties }, value };
};

const medium = buildMediumSchema();
const large = buildLargeSchema();

const cases = [
  { name: 'small (5 terminals)', schema: smallSchema, value: smallDefault },
  { name: 'medium (25 terminals)', schema: medium.schema, value: medium.value },
  { name: 'large (150 terminals)', schema: large.schema, value: large.value },
] as const;

for (const { name, schema, value } of cases) {
  describe(`load/render-delay: ${name}`, () => {
    // Headline render delay — node-tree mount with validation off.
    bench('[mount] nodeFromJSONSchema (validation off)', () => {
      nodeFromJSONSchema({ jsonSchema: schema, onChange: noop });
    });

    // Mode-flag control: no validator is supplied, so this does not measure validator compilation.
    // This synchronous row includes slot enqueueing, but excludes the later macrotask and verdict; it is not validation-complete mount latency.
    bench('[mount] nodeFromJSONSchema (validation on)', () => {
      nodeFromJSONSchema({
        jsonSchema: schema,
        onChange: noop,
        validationMode: VALIDATION_MODE,
      });
    });

    // Historical clone controls are retained separately from the new-engine mount rows.
    bench('[guard] clone(schema)', () => {
      clone(schema);
    });

    // Safety-clone cost #2: Form deep-clones the caller's defaultValue once per
    // mount so schema defaults never leak back into the caller's object.
    bench('[guard] clone(defaultValue)', () => {
      clone(value);
    });
  });
}
