import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** A nonempty default available at every scalar place in the extended corpus. */
const scalar: AuthoredSchema = { type: 'number', default: 1 };

/** A leaf with one attachment of each kind, inside the preserved subtree. */
const attachedLeaf: AuthoredSchema = {
  ...scalar,
  controls: { injectTo: () => undefined, resetInteraction: true },
};

/** A sibling's write leaves both kinds of attachment on the other run intact. */
const attached: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      kept: {
        type: 'object',
        properties: { attached: attachedLeaf, another: attachedLeaf },
      },
      unrelated: scalar,
    },
  },
  value: { kept: {} },
  operations: [{ kind: 'write', path: '/unrelated', value: 2 }],
};

/** Extent birth, a record-local value change, and resetting one array record. */
const records: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      records: {
        type: 'array',
        default: [{}, {}],
        items: { type: 'object', properties: { value: scalar } },
      },
    },
  },
  value: {},
  operations: [
    { kind: 'write', path: '/records/1/value', value: 2 },
    { kind: 'reset', path: '/records/1' },
  ],
};

/** Changing the selector withdraws one declaration and opens the other. */
const alternative: ReplayScene = {
  schema: {
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: { kind: { type: 'string' } },
    oneOf: [
      { properties: { kind: { const: 'a' }, before: scalar } },
      { properties: { kind: { const: 'b' }, after: scalar } },
    ],
  },
  value: { kind: 'a' },
  operations: [{ kind: 'write', path: '/kind', value: 'b' }],
};

/** The default is interpreted by a terminal instead of its authored child. */
const terminal: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      terminal: {
        type: 'object',
        options: { terminal: true },
        properties: { child: scalar },
        default: { child: 2 },
      },
    },
  },
  value: {},
  operations: [{ kind: 'reset', path: '/terminal' }],
};

/** Eight sibling gates depend on the value at their shared parent address. */
const parentReads: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        default: {},
        options: { omitEmpty: false },
        properties: Object.fromEntries(
          Array.from({ length: 8 }, (_, index) => [
            `v${index}`,
            { ...scalar, controls: { active: '../ !== undefined' } },
          ]),
        ),
      },
    },
  },
  value: {},
};

/** The eight pending leaves make empty container defaults overlap at each depth. */
const equalWriterLeaves = Object.fromEntries(
  Array.from({ length: 8 }, (_, index) => [`v${index}`, scalar]),
);

/** Three enclosing defaults propose their already projected empty shape. */
const equalWriters: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      branch: {
        type: 'object',
        default: { branch: { branch: {} } },
        options: { omitEmpty: false },
        properties: {
          branch: {
            type: 'object',
            default: { branch: {} },
            options: { omitEmpty: false },
            properties: {
              branch: {
                type: 'object',
                default: {},
                options: { omitEmpty: false },
                properties: equalWriterLeaves,
              },
            },
          },
        },
      },
    },
  },
  value: {},
};

/** Read both adjacent places except for the v0 to v1 edge. */
const ringGates = Array.from({ length: 8 }, (_, index) => ({
  name: `v${index}`,
  active:
    `./v${(index + 7) % 8} !== 2` +
    (index === 0 ? '' : ` && ./v${(index + 1) % 8} !== 2`),
}));

/** An ungated reading whose default can be supplied by a separate gate. */
const ringField: AuthoredSchema = { type: 'number' };

/** The ring gates select defaults while each field's value equation stays independent. */
const oneWayWait: ReplayScene = {
  schema: {
    type: 'object',
    properties: Object.fromEntries(
      ringGates.map(({ name }) => [name, ringField]),
    ),
    allOf: ringGates.map(({ name, active }) => ({
      controls: { active },
      properties: { [name]: { default: 1 } },
    })),
  },
  value: {},
};

/** Forms pinning producer shape classes independent of scale. */
export const producerReplays = {
  attached,
  records,
  alternative,
  terminal,
  parentReads,
  equalWriters,
  oneWayWait,
};
