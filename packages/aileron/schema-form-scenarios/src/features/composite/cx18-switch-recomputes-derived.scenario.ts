import type { CompositeCase } from './types';

/** Two shipping branches: total is declared in both (one shared node), eta only in express (a new node there). */
const shippingSchema = {
  type: 'object', controls: { discriminator: 'ship' }, required: ['ship'],
  properties: { base: { type: 'number' } },
  oneOf: [
    { properties: { ship: { const: 'standard' }, fee: { type: 'number' }, total: { type: 'number', controls: { derived: '../base + ../fee' } } } },
    { properties: { ship: { const: 'express' }, rush: { type: 'number' }, total: { type: 'number', controls: { derived: '../base + ../rush * 2' } },
      eta: { type: 'number', controls: { derived: '../rush + 1' } } } },
  ],
};

/** A branch switch evaluates each newly attached derived rule. */
export const cx18SwitchRecomputesDerived: CompositeCase = {
  scenario: {
    name: 'composite.cx18-switch-recomputes-derived',
    description: 'Switching shipping branches evaluates the newly selected formulas for the shared total and the entering eta field; while rush is empty they give no number and change nothing. A manual edit holds until a dependency of the active formula changes. Switching back evaluates the standard total again.',
    schema: shippingSchema,
    initialValue: { ship: 'standard', base: 10, fee: 3 },
    steps: [
      { action: 'batch', steps: [], expect: { values: { '/total': 13 } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/ship', value: 'express' }], expect: { values: { '/total': 13 }, shape: { '/eta': 'present' } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/rush', value: 4 }], expect: { values: { '/total': 18, '/eta': 5 } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/total', value: 99 }], expect: { values: { '/total': 99 } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/rush', value: 5 }], expect: { values: { '/total': 20, '/eta': 6 } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/ship', value: 'standard' }], expect: { values: { '/total': 13 }, shape: { '/eta': 'absent' } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/fee', value: 4 }], expect: { values: { '/total': 14 } } },
    ],
  },
};
