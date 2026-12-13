import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';

/** The host of facts s2c, rebuilt here so the scenes below own their schema. */
export const closingHost = {
  type: 'object',
  properties: { k: { type: 'string' } },
  allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
} as const;

/** Closes to terminal while `../on` holds, layered on any field. */
const closesOnOn = [
  { controls: { active: '../on' }, options: { terminal: true } },
] as const;

/**
 * Scene Y: terminal hosts closed in one Solve of an operation that has a later Solve, and kept
 * across later operations, so a kept reading could carry a payload the view map lacks.
 * @returns Scenes named for the host and the second Solve
 */
export const createKeptReadingScenes = (): CorpusScene[] => [
  {
    name: 'kept object host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'kept scalar host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'string', allOf: closesOnOn },
          },
        },
        { on: false, c: 'a' },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'kept object host, a default opens after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../flag': true } : {},
              },
            },
            flag: { type: 'boolean' },
            d: {
              type: 'string',
              default: 'dd',
              controls: { active: '../flag' },
            },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/d', 'e')],
  },
  {
    name: 'kept derived host, injection rewrites the derivation source after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../src': 'q' } : {},
              },
            },
            src: { type: 'string' },
            c: {
              ...closingHost,
              controls: { derived: '({ k: ../src })' },
            },
          },
        },
        { on: false, src: 'p' },
      ),
    steps: [
      writeAt('/on', true),
      writeAt('/src', 'r'),
      writeAt('/on', false),
      writeAt('/on', true),
    ],
  },
  {
    name: 'kept derived scalar host, injection rewrites the derivation source after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../src': 'q' } : {},
              },
            },
            src: { type: 'string' },
            c: {
              type: 'string',
              allOf: closesOnOn,
              controls: { derived: '../src' },
            },
          },
        },
        { on: false, src: 'p' },
      ),
    steps: [writeAt('/on', true), writeAt('/src', 'r')],
  },
  {
    name: 'opaque terminal written whole, then an injection and later operations',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            go: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../c': { k: 'b' }, '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'object', options: { terminal: true } },
          },
        },
        { c: { k: 'a' } },
      ),
    steps: [
      writeAt('/c', { k: 'z' }),
      writeAt('/go', true),
      writeAt('/other', 2),
    ],
  },
  {
    name: 'kept array host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'array', items: { type: 'string' }, allOf: closesOnOn },
          },
        },
        { on: false, c: ['a'] },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'closing host receives an equal whole write by injection after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1, '../c': { k: 'a' } } : {},
              },
            },
            other: { type: 'number' },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2)],
  },
];
