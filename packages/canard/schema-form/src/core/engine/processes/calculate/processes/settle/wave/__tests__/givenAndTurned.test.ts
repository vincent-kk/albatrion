import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import { replayInputs } from './fixtures/replayInputs';

type Write = Readonly<Record<string, unknown>>;

type Case = readonly [
  title: string,
  pieces: readonly object[],
  kept: unknown,
  first: Write,
  second: Write | undefined,
  course: Course,
];

/** What `/r/0/p` shows after the handlers, and after the caller turns the condition back. */
type Course = readonly [turned: unknown, back: unknown];

const number = { type: 'number' };
const rows = { items: number };
const controls = { active: '/a === 1' };
const turns = { '/a': 1, '/c': 1 };

/** `p` is an object as `/a` is on. */
const objectPiece = {
  properties: { p: { properties: { q: number }, controls } },
};
/** The row that holds `p` has a piece that gives `p` rows until `/c` turns. */
const rowsPiece = {
  controls: { active: '/c !== 1' },
  properties: { p: rows },
};

/** The pieces declare `p` in the only row of `r`. A handler writes, and one of the next wave where a second write is given. */
const giveAndTurn = (
  pieces: readonly object[],
  kept: unknown,
  first: Write,
  second?: Write,
): Course => {
  const write = (entries?: Write) => (value: unknown) =>
    value === 1 ? entries : undefined;
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: {
        a: number,
        c: number,
        u: { ...number, controls: { inject: write(second) } },
        w: {
          ...number,
          controls: { inject: write(second ? { ...first, '/u': 1 } : first) },
        },
        r: { type: 'array', items: { type: 'object', allOf: pieces } },
      },
    } as unknown as AuthoredSchema,
    { a: 0, c: 0, r: [kept === undefined ? {} : { p: kept }] },
    [{ set: ['/w', 1] }, { set: ['/c', 0] }],
  );
  const [turned, back] = outputs
    .slice(1)
    .map((output) => (output as { r: { p?: unknown }[] }).r[0].p);
  return [turned, back];
};

/** Every value is the answer of the Lean model; the table `given-and-turned` holds the wide forms. */
describe('a value given while the condition of what lies in it turns', () => {
  it.each<Case>([
    [
      'keeps the row for the field that had it as the handler wrote',
      [objectPiece, rowsPiece],
      undefined,
      { ...turns, '/r/0': { p: [9] } },
      undefined,
      [[undefined], [9]],
    ],
    [
      'keeps it as well where the condition turns in a later wave',
      [objectPiece, rowsPiece],
      undefined,
      { '/r': [{ p: [9] }] },
      turns,
      [[undefined], [9]],
    ],
    [
      'shows no value of its own at a row that the field keeps',
      [{ properties: { p: { type: 'array', controls } } }, rowsPiece],
      undefined,
      { ...turns, '/r/0': { p: [9] } },
      undefined,
      [[undefined], [9]],
    ],
    [
      'gives nothing to a row of a list that was hidden, whatever its condition was',
      [
        objectPiece,
        {
          properties: {
            p: {
              type: 'array',
              allOf: [{ controls: { active: '/c !== 1' }, items: number }],
            },
          },
        },
      ],
      [7],
      { ...turns, '/r': [{ p: [9] }] },
      undefined,
      [[7], [undefined]],
    ],
    [
      'counts nothing it gave as an original below a field that shows a list',
      [
        {
          properties: {
            p: {
              properties: {
                x: {
                  type: 'object',
                  allOf: [
                    {
                      controls: { active: '/c === 1' },
                      properties: { y: number },
                    },
                  ],
                },
              },
              controls,
            },
          },
        },
      ],
      [7],
      { ...turns, '/r': [{ p: { x: { y: 9 } } }] },
      undefined,
      [[7], [7]],
    ],
    [
      'ends what the rows of a hidden list kept once the list around it is given anew',
      [objectPiece, rowsPiece],
      [7],
      turns,
      { '/r': [{ p: [9] }] },
      [[9], [undefined]],
    ],
  ])('%s', (_, pieces, kept, first, second, course) => {
    expect(giveAndTurn(pieces, kept, first, second)).toEqual(course);
  });
});
