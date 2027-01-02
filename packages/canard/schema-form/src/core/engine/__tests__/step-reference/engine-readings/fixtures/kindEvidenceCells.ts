import type { Schema } from '../../types';
import { authorSlot } from './authorSlot';

/** Declaration positions whose admitting kind is compared. */
const positions = ['property', 'items', 'prefixItems', 'root'] as const;

/** The declaration that can settle the slot before the literal is inferred. */
const deciders = [
  'own-type',
  'own-const',
  'own-properties',
  'parent-fixed',
  'field-allOf',
  'parent-gated',
  'none',
] as const;

/** Literal evidence that cannot determine a kind by itself. */
const literals = [
  ['mixed-enum', { enum: ['a', 1] }],
  ['empty-enum', { enum: [] }],
  ['container-const', { const: { a: 2 } }],
] as const;

/** Authored locations where the unusable evidence can appear. */
const placements = [
  'own',
  'parent-fixed',
  'parent-gated',
  'field-allOf',
] as const;

type Position = (typeof positions)[number];
type Placement = (typeof placements)[number];
type Entry = readonly [Placement, Schema];

interface KindEvidenceCell {
  /** Stable name matching the probe table. */
  name: string;
  /** Authored document passed to both compilers. */
  schema: Schema;
  /** Engine location of a static const conflict reserved for A120. */
  constConflictPath?: string;
  /** A gated parent gives the slot a kind independently of the literal. */
  hasGatedKind?: true;
}

/**
 * Generate kind evidence for every writable location and declaration order.
 * @returns One cell for each combination and each writable ordering.
 */
export function kindEvidenceCells(): KindEvidenceCell[] {
  const cells: KindEvidenceCell[] = [];
  for (const decider of deciders)
    for (const position of positions)
      for (const [literal, unusable] of literals)
        for (const placement of placements) {
          const type = literal === 'container-const' ? 'object' : 'string';
          const choices = {
            'own-type': ['own', { type }],
            'own-const': ['own', { const: 'a' }],
            'own-properties': [
              'own',
              { properties: { a: { type: 'number' } } },
            ],
            'parent-fixed': ['parent-fixed', { type }],
            'field-allOf': ['field-allOf', { type }],
            'parent-gated': ['parent-gated', { type }],
            none: undefined,
          } satisfies Record<typeof decider, Entry | undefined>;
          const deciding = choices[decider];
          if (
            position === 'root' &&
            (placement.startsWith('parent-') ||
              deciding?.[0].startsWith('parent-'))
          )
            continue;
          const isConstConflict =
            decider === 'own-const' && literal === 'container-const';
          if (isConstConflict && placement === 'own') continue;
          const unusableEntry: Entry = [placement, unusable];
          const name = [position, decider, literal, placement].join('/');
          const entries = deciding
            ? [deciding, unusableEntry]
            : [unusableEntry];
          if (
            deciding &&
            ((placement.startsWith('parent-') &&
              deciding[0].startsWith('parent-')) ||
              (placement === 'field-allOf' && deciding[0] === placement))
          )
            cells.push({
              name: name + '/unusable-first',
              schema: authorSlot(position, [unusableEntry, deciding]),
              ...(decider === 'parent-gated' && { hasGatedKind: true }),
            });
          cells.push({
            name: name + '/decider-first',
            schema: authorSlot(position, entries),
            ...(decider === 'parent-gated' && { hasGatedKind: true }),
            ...(isConstConflict && placement === 'parent-fixed'
              ? { constConflictPath: parentConflictPath(position) }
              : {}),
          });
        }
  return cells;
}

/**
 * Locate the second const in the ungated parent fragment.
 * @param position - Position identifying its structural route.
 * @returns Authored schema pointer for the conflict.
 */
function parentConflictPath(position: Position): string {
  if (position === 'items') return '#/properties/list/allOf/0/items';
  if (position === 'prefixItems')
    return '#/properties/list/allOf/0/prefixItems/0';
  return '#/allOf/0/properties/x';
}
