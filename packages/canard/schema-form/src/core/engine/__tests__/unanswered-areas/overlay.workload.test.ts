import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { divideForms } from '../fixtures/divideForms';
import { type Form, playForm } from './fixtures/playForm';

const generator = resolve(
  __dirname,
  '../../../../../tools/model-scenes/boundary-generators/overlay-02.mjs',
);
const forms: Form[] = execFileSync(process.execPath, [generator], {
  encoding: 'utf8',
})
  .trimEnd()
  .split('\n')
  .map((line) => JSON.parse(line));
const pairs = forms.flatMap((plain, index) =>
  index % 2
    ? []
    : [{ name: String(plain.name), plain, active: forms[index + 1]! }],
);
const { parts, names, judged } = divideForms(pairs, 50);

it.each(parts)(
  'preserves readings, reports and handler order with an unrelated true condition from %s',
  (_first, part) => {
    for (const { name, plain, active } of part) {
      expect(active.name).toBe(name.replace(/plain$/, 'active'));
      if (name.includes('/bare/') && name.includes('/type/')) {
        const code = name.includes('/allOf/')
          ? FormErrorCode.AllOfTypeRedefinition
          : FormErrorCode.SharedNodeKindConflict;
        for (const form of [plain, active])
          expect(() => playForm(form), name).toThrow(
            expect.objectContaining({ code }),
          );
        continue;
      }
      const readings = playForm(plain);
      expect(playForm(active), name).toEqual(readings);
      if (name.includes('/bare/')) {
        expect(typeof readings, name).not.toBe('string');
        const calls = observeHandlers(plain);
        expect(calls, name).toContain('first');
        expect(calls, name).toContain('second');
        expect(observeHandlers(active), name).toEqual(calls);
      }
    }
  },
);

it('judges every generated pair once', () => {
  expect(judged).toEqual(names);
  expect(forms).toHaveLength(500);
});

/** Observe two independent fixed handlers beside the pieces, in their actual invocation order. */
function observeHandlers({ schema, initial }: Form): string[] {
  const calls: string[] = [];
  const handler = (key: string) => ({
    type: 'number',
    controls: {
      inject: () => {
        calls.push(key);
        return {};
      },
    },
  });
  const root = buildFieldNodeTree({
    jsonSchema: {
      ...schema,
      properties: {
        ...(schema.properties as object),
        first: handler('first'),
        second: handler('second'),
      },
    } as any,
    defaultValue: { ...(initial as object), first: 1, second: 2 },
    validator: createTestValidator(),
  });
  mountFieldNode(root);
  root.setValue({ second: 4, first: 3 });
  return calls;
}
