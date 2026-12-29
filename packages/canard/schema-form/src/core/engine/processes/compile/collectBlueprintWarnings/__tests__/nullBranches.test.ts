import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

const number = { type: 'number' };
/** Open `p`, an object or null whose null branch states more, and list the warnings and the output while `on` is 0 and 1. */
const open = (branch: object) => {
  const codes: string[] = [];
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        p: {
          type: ['object', 'null'],
          oneOf: [
            { type: 'object', properties: { x: number } },
            { type: 'null', ...branch },
          ],
        },
      },
    },
    defaultValue: { on: 0, p: { x: 3 } },
    errorReporter: {
      hasConsumer: () => true,
      report: ({ code }: { code: string }) => codes.push(code),
    },
  } as Parameters<typeof buildFieldNodeTree>[0]) as unknown as FieldNode;
  mountFieldNode(root);
  const closed = root.outputValue;
  root.find('/on')!.setValue(1);
  return { outputs: [closed, root.outputValue], codes };
};

/** The outputs are answers of the model. */
it('reads the condition of a null branch and warns of nothing', () => {
  const { outputs, codes } = open({ controls: { active: '/on === 1' } });
  // Null is the only type while the branch is chosen, so the object has no value there.
  expect(outputs).toEqual([{ on: 0, p: { x: 3 } }, { on: 1 }]);
  expect(codes).not.toContain(FormWarningCode.NullBranchIgnoredForForm);
});

it('warns of properties on a null branch, which make no field', () => {
  const { outputs, codes } = open({
    properties: { z: { ...number, default: 3 } },
  });
  expect(outputs).toEqual([
    { on: 0, p: { x: 3 } },
    { on: 1, p: { x: 3 } },
  ]);
  expect(codes).toContain(FormWarningCode.NullBranchIgnoredForForm);
});
