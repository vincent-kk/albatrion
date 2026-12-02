import type { Schema, Write } from '../types';

/** Branch declaration that also supports an opaque container strategy. */
const object = {
  type: 'object',
  properties: { nested: { type: 'object' }, list: { type: 'array' } },
} as const;

/** A custom input that requests one terminal field. */
const editor = { presentation: { FieldInput: () => null } };

/** Starting data covers retained, nested, array and removed keys. */
const initial = {
  keep: 1,
  remove: 2,
  nested: { old: 3 },
  list: [{ old: 4 }],
};

/** Explicitly named merge keys and an own key to remove. */
const patch = {
  remove: undefined,
  nested: { next: 5 },
  list: [{ next: 6 }],
};

/** A whole write used to verify exactly the supplied membership. */
export const terminalWholeValue = { nested: { only: 8 } };

/** Expected contents after recursively applying the patch to a readable value. */
const merged = { keep: 1, nested: { old: 3, next: 5 }, list: [{ next: 6 }] };

/** One history with independently pinned values for both write modes. */
interface TerminalMergeCase {
  /** Stable case name. */
  name: string;
  /** Authored form including any terminal selection. */
  schema: Schema;
  /** Data supplied at load. */
  data: unknown;
  /** Caller write using merge mode. */
  merge: Write;
  /** Field whose contents are checked after each write. */
  path: string;
  /** Local contents after merging. */
  expected: unknown;
  /** Whole replacement supplied after the merge. */
  whole?: unknown;
  /** A bare schema can be interpreted by the reference but cannot mount. */
  referenceOnly?: true;
}

/** Payload and write addressed to the root. */
const rootMerge = {
  data: initial,
  merge: { path: '', value: patch, merge: true },
  path: '',
  expected: merged,
} as const;

/** Payload and write addressed to the only declared property. */
const nestedMerge = {
  data: { p: initial },
  merge: { path: '/p', value: patch, merge: true },
  path: '/p',
  expected: merged,
} as const;

/** A union with no declared child routes. */
const routelessUnion = { type: ['object', 'string'] };

/** A mountable field with its type contributed by a fragment. */
const untypedField = { allOf: [routelessUnion] };

/** Terminal and routeless merge histories exercised by both implementations. */
export const terminalMergeCases: readonly TerminalMergeCase[] = [
  {
    ...rootMerge,
    name: 'root routeless union',
    schema: routelessUnion,
  },
  {
    ...nestedMerge,
    name: 'nested routeless union',
    schema: { type: 'object', properties: { p: routelessUnion } },
  },
  {
    ...rootMerge,
    name: 'root bare untyped field',
    schema: {},
    referenceOnly: true,
  },
  {
    ...nestedMerge,
    name: 'nested bare untyped field',
    schema: { type: 'object', properties: { p: {} } },
    referenceOnly: true,
  },
  {
    ...rootMerge,
    name: 'root untyped field with an authored type contribution',
    schema: untypedField,
  },
  {
    ...nestedMerge,
    name: 'nested untyped field with an authored type contribution',
    schema: { type: 'object', properties: { p: untypedField } },
  },
  {
    ...rootMerge,
    name: 'explicit terminal object',
    schema: { ...object, options: { terminal: true } },
  },
  {
    ...rootMerge,
    name: 'editor terminal object',
    schema: { ...object, ...editor },
  },
  {
    name: 'gated terminal object',
    schema: {
      type: 'object',
      properties: { p: object, close: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './close' },
          properties: { p: { options: { terminal: true } } },
        },
      ],
    },
    data: { p: initial, close: true },
    merge: { path: '/p', value: patch, merge: true },
    path: '/p',
    expected: merged,
  },
  {
    ...rootMerge,
    name: 'editor terminal union with declared children',
    schema: { ...object, type: ['object', 'string'], ...editor },
  },
  {
    name: 'terminal object holding unread text',
    schema: { ...object, options: { terminal: true } },
    data: 'unread text',
    merge: { path: '', value: { list: [], nested: {} }, merge: true },
    path: '',
    expected: { list: [], nested: {} },
  },
  {
    name: 'terminal object named by a parent merge',
    schema: {
      type: 'object',
      properties: { p: { ...object, options: { terminal: true } } },
    },
    data: { p: initial },
    merge: { path: '', value: { p: patch }, merge: true },
    path: '/p',
    expected: merged,
  },
  {
    name: 'scalar',
    schema: { type: 'number' },
    data: 2,
    merge: { path: '', value: 4, merge: true },
    path: '',
    expected: 4,
    whole: 8,
  },
];
