import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '../../../../../../errors';
import { blueprint } from '../../blueprint';

/**
 * An object whose virtual group declares a `default` for its two members.
 * @param value - The group's authored `controls.default`
 * @returns The authored root schema
 */
const form = (value: unknown) => ({
  type: 'object',
  properties: { a: { type: 'string' }, b: { type: 'string' } },
  options: {
    virtual: { group: { fields: ['a', 'b'], controls: { default: value } } },
  },
});

it.each([[['only one']], [['one', 'two', 'three']], ['not a tuple']])(
  'rejects the group default %j that is not a tuple as long as the members',
  (value) => {
    const collect = vi.fn();
    expect(() => blueprint(form(value), { collect })).toThrow(
      expect.objectContaining({ code: FormErrorCode.InvalidControlShape }),
    );
    expect(collect).toHaveBeenCalledWith({
      code: FormErrorCode.InvalidControlShape,
      level: 'error',
      schemaPath: '#/options/virtual/group/controls/default',
      details: { group: 'controls', key: 'default', expected: 'array of 2' },
    });
  },
);

it.each([[['a', 'b']], [[undefined, 'b']], [undefined]])(
  'accepts the group default %j',
  (value) => {
    expect(() => blueprint(form(value))).not.toThrow();
  },
);
