import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** A list whose untouched items stay borrowable while a sibling changes. */
const list: AuthoredSchema = { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } };
const items = Array.from({ length: 6 }, (_, a) => ({ a }));

/** Two boxes, each terminal until its own switch opens it. */
const boxes: AuthoredSchema = {
  type: 'object',
  properties: {
    closedA: { type: 'boolean' },
    closedB: { type: 'boolean' },
    boxA: { type: 'object', properties: { p: { type: 'number', default: 1 }, q: { type: 'string' } } },
    boxB: { type: 'object', properties: { p: { type: 'number', default: 2 }, q: { type: 'string' } } },
  },
  allOf: [
    { controls: { active: './closedA === true' }, properties: { boxA: { options: { terminal: true } } } },
    { controls: { active: './closedB === true' }, properties: { boxB: { options: { terminal: true } } } },
  ],
};

/**
 * Coverage case: after a box opened in an earlier operation, a later Solve borrows every interval the frozen change
 * history finds unchanged (rule P5 of the opening coverage), including the one at Solve 4.
 */
export const borrowAuditCoverageScenes: readonly (readonly [string, ReplayScene])[] = [
  ['audit 3: a box opened in an earlier operation, then another box opens', {
    schema: { type: 'object', properties: { holder: boxes, rows: list } },
    value: { holder: { closedA: true, closedB: true, boxA: { q: 'a' }, boxB: { q: 'b' } }, rows: items },
    operations: [
      { kind: 'write', path: '/holder/closedA', value: false },
      { kind: 'write', path: '/rows/2/a', value: 20 },
      { kind: 'write', path: '/holder/closedB', value: false },
      { kind: 'write', path: '/rows/3/a', value: 30 },
      { kind: 'reset', path: '' },
    ],
  }],
];
