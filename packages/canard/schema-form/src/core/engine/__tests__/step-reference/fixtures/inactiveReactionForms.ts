import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

/** Lower whole write and higher leaf write overlap at a hidden child. */
export const hiddenOverlap = {
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      o: {
        type: 'object',
        properties: {
          p: { type: 'string' },
          q: { type: 'string', controls: { active: '/on === true' } },
        },
      },
      parent: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            value === 'P' ? { '../o': { p: 'Pp', q: 'Pq' } } : {},
        },
      },
      leaf: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            value === 'L' ? { '../o/q': 'Lleaf' } : {},
        },
      },
    },
  } satisfies AuthoredSchema,
  initial: { on: false, o: { p: 'p0', q: 'q0' } },
  write: { parent: 'P', leaf: 'L' },
};

/** A whole write mentions only one of two inactive descendants. */
export const inactiveNestedWrite = {
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      object: {
        type: 'object',
        properties: {
          y: { type: 'string', controls: { active: '/on === true' } },
          nested: {
            type: 'object',
            properties: {
              q: { type: 'string', controls: { active: '/on === true' } },
            },
          },
        },
      },
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '../object': { nested: { q: 'newq' } } } : {},
        },
      },
    },
  } satisfies AuthoredSchema,
  initial: { on: false, object: { y: 'y0', nested: { q: 'q0' } } },
};

/** A virtual write expands to members below a hidden owner. */
export const inactiveTupleWrite = {
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      box: {
        type: 'object',
        properties: { m: { type: 'string' }, n: { type: 'string' } },
        options: { virtual: { pair: { fields: ['m', 'n'] } } },
        controls: { active: '/on === true' },
      },
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '../box/pair': ['x', 'y'] } : {},
        },
      },
    },
  } satisfies AuthoredSchema,
  initial: { on: false, box: { m: 'm0', n: 'n0' } },
};

/** Caller closes a live owner, the first reaction revives it, and the next closes it. */
export const revivalThenDeparture = {
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '../on': true, '../o/y': 'new' } : {},
        },
      },
      o: {
        type: 'object',
        properties: { y: { type: 'string' } },
        controls: { active: '/on === true' },
      },
      closeAgain: {
        type: 'string',
        controls: {
          derived: '/o/y === "new" ? "closed" : /closeAgain',
          injectTo: (value: unknown) =>
            value === 'closed' ? { '../on': false } : {},
        },
      },
    },
  } satisfies AuthoredSchema,
  initial: { on: true, o: { y: 'y0' } },
  write: { on: false, source: true },
};
