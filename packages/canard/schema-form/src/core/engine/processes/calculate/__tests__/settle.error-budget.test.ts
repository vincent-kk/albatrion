import { describe, expect, it } from 'vitest';

import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import { SchemaFormError } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

// filid:contract settle-budget-expression-errors
describe('expression failures on load', () => {
  it('ERROR-004 ERROR-005 58C-01 reports the failing formula while keeping the initial cycle values', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        left: { type: 'number', controls: { derived: '../right + 1' } },
        right: { type: 'number', controls: { derived: '../left + 1' } },
        bad: {
          type: 'string',
          controls: {
            derived: '(() => { throw new Error("bad derive") })()',
          },
        },
      },
    });
    let caught: unknown;
    try {
      loadFieldNodeAtMount(root, { left: 0, right: 0 }, WriteOption.Overwrite);
    } catch (error) {
      caught = error;
    }
    if (!(caught instanceof SchemaFormError))
      throw new Error('Expected form error');
    expect(caught.code).toBe('SCHEMA_FORM_ERROR.EXPRESSION_THREW');
    expect(caught.details.path).toBe('/bad');
    expect(root.__outputValue__).toEqual({ left: 0, right: 0 });
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
    });
  });
});
