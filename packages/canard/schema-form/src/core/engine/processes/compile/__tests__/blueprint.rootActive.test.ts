import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '../../../../../errors';
import { blueprint } from '../compile';

it.each([false, 'true', ' false ', '1 === 1', '@.enabled', './x ==='])(
  'rejects active %j on the root and throughout its reference chain',
  (active) => {
    const declaration = { type: 'object', controls: { active } };
    for (const [schema, schemaPath] of [
      [declaration, '#/controls/active'],
      [
        {
          controls: { active: true },
          $ref: '#/$defs/a',
          $defs: { a: { $ref: '#/$defs/b' }, b: declaration },
        },
        '#/$defs/b/controls/active',
      ],
    ] as const) {
      const collect = vi.fn();
      const code = FormErrorCode.InvalidControlShape;
      const guidance = expect.stringMatching(
        /root must stay active.*render.*Form.*object.*active/i,
      );
      expect
        .soft(() => blueprint(schema, { collect }))
        .toThrow(
          expect.objectContaining({
            code,
            message: guidance,
            details: expect.objectContaining({ schemaPath, guidance }),
          }),
        );
      expect.soft(collect).toHaveBeenCalledWith({
        code,
        schemaPath,
        level: 'error',
        details: {
          group: 'controls',
          key: 'active',
          expected: 'true',
          guidance,
        },
      });
    }
  },
);

it('allows only the fragment to turn off beneath an unconditional root reference', () => {
  const body = {
    type: 'object',
    controls: { active: true },
    allOf: [{ $ref: '#/$defs/fragment' }],
  };
  const fragment = { type: 'object', controls: { active: './enabled' } };
  const schema = { $ref: '#/$defs/body', $defs: { body, fragment } };
  expect(
    blueprint(schema).expressions.map((entry) => entry.schemaPath),
  ).toEqual(['#/$defs/fragment/controls/active']);
  expect(() => blueprint({ ...schema, $ref: '#/$defs/fragment' })).toThrow(
    expect.objectContaining({ code: FormErrorCode.InvalidControlShape }),
  );
});
