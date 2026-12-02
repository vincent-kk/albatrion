import { it } from 'vitest';

import { createStrategyJudge } from './fixtures/strategy/createStrategyJudge';
import { strategyPropertyOverlay } from './fixtures/strategy/strategyPropertyOverlay';
import { branch, flag, terminal } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';

/** Strict comparison for this set of histories. */
const expectStrategyHistory = createStrategyJudge('votes', 22, [
  'public',
  'selected',
]);

it('closes an abstaining branch and opens the edited payload', () => {
  expectStrategyHistory({
    name: 'abstaining property',
    schema: strategySwitchSchema(branch),
    data: { close: false, p: { x: 1 } },
    operations: [
      { path: '/p/x', value: 2 },
      { path: '/close', value: true },
      { path: '/p', value: { x: 3, extra: 4 } },
      { path: '/close', value: false },
    ],
    boundaries: 5,
  });
});

it('changes strategy across object discriminator arms', () => {
  expectStrategyHistory({
    name: 'discriminator object arms',
    schema: {
      type: 'object',
      properties: { tag: { type: 'string' } },
      controls: { discriminator: 'tag' },
      oneOf: [
        { properties: { tag: { const: 'whole' }, p: terminal } },
        { properties: { tag: { const: 'parts' }, p: branch } },
      ],
    },
    data: { tag: 'whole', p: { x: '2' } },
    operations: [
      { path: '/tag', value: 'parts' },
      { path: '/tag', value: 'whole' },
    ],
    boundaries: 3,
  });
});

it.each(['anyOf', 'allOf'] as const)(
  'reduces each selected %s contribution',
  (keyword) => {
    expectStrategyHistory({
      name: 'independent ' + keyword + ' contributions',
      schema: {
        type: 'object',
        properties: { a: flag, b: flag },
        [keyword]: [
          strategyPropertyOverlay('./a', terminal),
          strategyPropertyOverlay('./b', branch),
        ],
      },
      data: { a: true, b: false, p: { x: '2' } },
      operations: [
        { path: '/b', value: true },
        { path: '/a', value: false },
        { path: '/b', value: false },
      ],
      boundaries: 4,
    });
  },
);

it.each(['oneOf', 'anyOf'] as const)(
  'uses the sole eligible %s property facet',
  (keyword) => {
    expectStrategyHistory({
      name: 'sole ' + keyword + ' property',
      schema: {
        type: 'object',
        [keyword]: [
          { properties: { p: terminal } },
          { properties: { other: flag } },
        ],
      },
      data: { p: { x: '2' } },
      operations: [{ path: '/p', value: { x: '3', extra: 9 } }],
      boundaries: 2,
    });
  },
);

it.each(['oneOf', 'anyOf'] as const)(
  'takes no votes from several plain %s property facets',
  (keyword) => {
    expectStrategyHistory({
      name: 'shared ' + keyword + ' property',
      metadataPaths: ['/p'],
      schema: {
        type: 'object',
        properties: { a: flag },
        [keyword]: [
          { properties: { a: { const: true }, p: terminal } },
          { properties: { a: { const: false }, p: terminal } },
        ],
      },
      data: { a: true, p: { x: '2' } },
      operations: [{ path: '/a', value: false }],
      boundaries: 2,
    });
  },
);

it('reads an inline editor vote written on the host itself', () => {
  expectStrategyHistory({
    name: 'field-local overlay',
    schema: {
      type: 'object',
      properties: {
        close: flag,
        unrelated: flag,
        p: {
          ...branch,
          allOf: [
            {
              controls: { active: '../close' },
              options: { terminal: undefined },
              presentation: { FieldInput: () => null },
            },
          ],
        },
      },
    },
    data: { close: false, unrelated: false, p: { x: '2' } },
    operations: [
      { path: '/unrelated', value: true },
      { path: '/close', value: true },
    ],
    boundaries: 3,
  });
});

it.each([false, true])(
  'keeps an explicit veto when the last authored flag is %s',
  (last) => {
    expectStrategyHistory({
      name: 'overlapping root flags ending ' + last,
      metadataPaths: [{ terminalOptionAt: '' }],
      schema: {
        ...branch,
        options: { terminal: !last },
        allOf: [
          { options: { terminal: !last } },
          { options: { terminal: last } },
          { options: { omitEmpty: false } },
        ],
      },
      data: { x: '2' },
      operations: [{ path: '/x', value: 3 }],
      boundaries: 2,
    });
  },
);

it('allows an abstaining metadata overlay on an opaque host', () => {
  expectStrategyHistory({
    name: 'terminal with title overlay',
    metadataPaths: [{ terminalOptionAt: '/p' }],
    schema: {
      type: 'object',
      properties: { close: flag, p: terminal },
      allOf: [strategyPropertyOverlay('./close', { title: 'Value' })],
    },
    data: { close: false, p: { x: '2' } },
    operations: [{ path: '/close', value: true }],
    boundaries: 2,
  });
});

it('lets the reference holder vote separately from the target', () => {
  expectStrategyHistory({
    name: 'reference holder veto',
    metadataPaths: [{ terminalOptionAt: '/p' }],
    schema: {
      type: 'object',
      properties: { p: { $ref: '#/$defs/p', options: { terminal: false } } },
      $defs: { p: terminal },
    },
    data: { p: { x: '2' } },
    operations: [{ path: '/p/x', value: 3 }],
    boundaries: 2,
  });
});

/** Inline input recognized by the same mount predicate in each implementation. */
const editor = { ...branch, presentation: { FieldInput: () => null } };

it.each([false, true])(
  'combines an inline editor with another terminal vote (editor first: %s)',
  (first) => {
    expectStrategyHistory({
      name: 'terminal editor first ' + first,
      schema: {
        type: 'object',
        properties: { flag, p: first ? editor : terminal },
        allOf: [{ properties: { p: first ? terminal : editor } }],
      },
      data: { flag: false, p: { x: '2' } },
      operations: [{ path: '/flag', value: true }],
      boundaries: 2,
    });
  },
);

it.each([false, true])(
  'mounts an inline editor at a sole gated property (initially active: %s)',
  (active) => {
    expectStrategyHistory({
      name: 'sole gated editor initially ' + active,
      schema: {
        type: 'object',
        properties: { close: flag, unrelated: flag },
        allOf: [strategyPropertyOverlay('./close', editor)],
      },
      data: { close: active, unrelated: false },
      operations: [
        { path: '/unrelated', value: true },
        { path: '/close', value: !active },
      ],
      boundaries: 3,
    });
  },
);

it.each([false, true])(
  'compares editor layouts with a fixed explicit veto: %s',
  (veto) => {
    expectStrategyHistory({
      name: 'inline editor with veto ' + veto,
      schema: {
        type: 'object',
        properties: { flag, p: editor },
        allOf: [
          {
            properties: {
              p: veto ? { options: { terminal: false } } : { title: 'Value' },
            },
          },
        ],
      },
      data: { flag: false, p: { x: '2' } },
      operations: [{ path: '/flag', value: true }],
      boundaries: 2,
    });
  },
);

it.each(['property', 'items', 'prefixItems'] as const)(
  'keeps the deciding union row’s own routes at %s',
  (binding) => {
    const withoutRoutes = { type: ['object', 'string'] };
    const facets = [
      {
        controls: { active: '../a' },
        [binding]: binding === 'items' ? withoutRoutes : [withoutRoutes],
      },
      {
        controls: { active: '../b' },
        [binding]: binding === 'items' ? branch : [branch],
      },
    ];
    const named = binding === 'property';
    expectStrategyHistory({
      name: 'deciding row at ' + binding,
      schema: {
        type: 'object',
        properties: {
          a: flag,
          b: flag,
          ...(!named && { p: { type: 'array', allOf: facets } }),
        },
        ...(named && {
          allOf: [
            strategyPropertyOverlay('./a', withoutRoutes),
            strategyPropertyOverlay('./b', branch),
          ],
        }),
      },
      data: { a: true, b: true, p: named ? { x: '2' } : [{ x: '2' }] },
      operations: [
        { path: '/a', value: false },
        { path: '/a', value: true },
      ],
      boundaries: 3,
    });
  },
);
