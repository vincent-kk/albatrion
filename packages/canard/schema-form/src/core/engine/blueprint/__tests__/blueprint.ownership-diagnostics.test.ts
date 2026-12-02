import { expect, it, vi } from 'vitest';

import { FormWarningCode } from '../../../../errors';
import { blueprint } from '../blueprint';

it.each([false, true])(
  'diagnoses opposing explicit terminal statements with base=%s',
  (terminal) => {
    const collect = vi.fn();
    const schema = {
      type: 'object',
      properties: { x: { type: 'number' } },
      readOnly: true,
      options: { terminal },
      allOf: [{ options: { terminal: !terminal } }],
    };
    blueprint(schema, { collect });
    const lock = expect.objectContaining({
      code: FormWarningCode.LockOnNonTerminalObject,
    });
    const withTarget = {
      ...schema,
      controls: { fields: [{ targets: ['x'], controls: {} }] },
    };
    expect(collect).toHaveBeenCalledWith(lock);
    expect(() => blueprint(withTarget)).not.toThrow();
  },
);
