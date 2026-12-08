import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** A box that is terminal while `closed` is true; `p` is filled by its default once the box opens. */
const holder = (pFirst: boolean): AuthoredSchema => {
  const q: Record<string, AuthoredSchema> = { q: { type: 'string' } };
  const p: Record<string, AuthoredSchema> = { p: { type: 'number', default: 2 } };
  return {
    type: 'object',
    properties: {
      holder: {
        type: 'object',
        properties: { closed: { type: 'boolean' }, box: { type: 'object', properties: pFirst ? { ...p, ...q } : { ...q, ...p } } },
        allOf: [{ controls: { active: './closed === true' }, properties: { box: { options: { terminal: true } } } }],
      },
      other: { type: 'number' },
    },
  };
};

/**
 * Scenes where an opened box's load changes at one path (a default filled under it) while a sibling under the same
 * box is borrowable: the filled field ordered after the borrowable one, and before it. A borrowed sibling must not
 * carry a stale load into the view's load protection, so the load protection, the load start and every public
 * channel equal the base (rule O1').
 */
export const openingExtentGuardScenes: readonly (readonly [string, ReplayScene])[] = [
  ['an opened box whose default-filled field follows a borrowable sibling', {
    schema: holder(false),
    value: { holder: { closed: true, box: { q: 'b' } } },
    operations: [
      { kind: 'write', path: '/holder', value: { closed: false, box: { q: 'b' } } },
      { kind: 'write', path: '/other', value: 1 },
    ],
  }],
  ['an opened box whose default-filled field precedes a borrowable sibling', {
    schema: holder(true),
    value: { holder: { closed: true, box: { q: 'b' } } },
    operations: [
      { kind: 'write', path: '/holder', value: { closed: false, box: { q: 'b' } } },
      { kind: 'write', path: '/other', value: 1 },
    ],
  }],
];
