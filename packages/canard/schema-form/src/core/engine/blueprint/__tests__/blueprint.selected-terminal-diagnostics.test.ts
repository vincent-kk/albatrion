import { expect, it, vi } from 'vitest';

import { FormWarningCode } from '@/schema-form/errors';

import { blueprint } from '../blueprint';

it('keeps the condition of a same-address narrowing out of the opaque subtree warning', () => {
  const schema = {
    type: ['string', 'number'],
    allOf: [{ controls: { active: '@.narrow' }, type: 'number' }],
  };
  const collect = vi.fn();
  blueprint(schema, { collect, useSelectedStrategy: true });
  expect(collect).not.toHaveBeenCalled();
});

it.each([
  { canBranch: true, terminal: false },
  { canBranch: false, terminal: true },
])(
  'warns about the child control only under a proven terminal (can branch: $canBranch)',
  ({ canBranch, terminal }) => {
    const collect = vi.fn();
    blueprint(
      {
        type: 'object',
        options: { terminal },
        properties: {
          x: { type: 'number', controls: { active: '@.enabled' } },
        },
        ...(canBranch && { allOf: [{ options: { terminal: true } }] }),
      },
      { collect, useSelectedStrategy: true },
    );
    expect(collect.mock.calls.map(([warning]) => warning.code)).toEqual(
      canBranch ? [] : [FormWarningCode.TerminalSubtreeKeyIgnoredForForm],
    );
  },
);
