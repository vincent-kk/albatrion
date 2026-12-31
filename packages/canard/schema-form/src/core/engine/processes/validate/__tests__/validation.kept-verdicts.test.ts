import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import { type FieldNode, FieldNodeEventType } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface/type';

/** The rules of `kept-verdicts` in the detail document. `keptErrors.workload.test.ts` walks the rest of them. */

const number = { type: 'number' };
const either = { type: ['number', 'object'], properties: { x: number } };
const refused = { dataPath: '/p', message: 'refused', rejectedKey: 'extra' };
const at = (dataPath: string, message = dataPath) => ({ dataPath, message });

/** Open a form that is judged on request; `answer` decides what the next validation says. */
const open = (properties: object, defaultValue: object) => {
  let issues: readonly object[] = [];
  let wait: Promise<unknown> | undefined;
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue,
    validationMode: ValidationMode.OnRequest,
    validator: {
      compile: () => async () => {
        const given = issues;
        await wait;
        return given;
      },
      compileGuard: () => () => true,
    },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  const judge = (path: string, ...next: readonly object[]) => {
    issues = next;
    return (root.find(path) as FieldNode).validate();
  };
  const list = (path: string) =>
    root.find(path)?.errors.map(({ message }) => message);
  const merge = (value: object) =>
    root.setValue(value as never, SetValueOption.Merge);
  const count = (path: string, bit: number) => {
    let heard = 0;
    root.find(path)?.subscribe(({ type }) => void (type & bit && heard++));
    return () => heard;
  };
  const delay = (until?: Promise<unknown>) => void (wait = until);
  return { root, judge, list, merge, count, delay };
};

it('takes back an error that the node above shows, when its place is judged again', async () => {
  const { judge, list, count } = open({ p: either }, { p: 1 });
  await judge('', at('', 'own'), refused);
  expect(list('')).toEqual(['own', 'refused']);
  const readHeard = count('', FieldNodeEventType.UpdateError);
  await judge('/p');
  expect(list('')).toEqual(['own']);
  expect(readHeard()).toBe(1);
});

it('leaves the node above alone when no validation covered it', async () => {
  const { judge, list, merge } = open({ p: either }, { p: 1 });
  await judge('/p', refused);
  expect([list(''), list('/p')]).toEqual([[], []]);
  merge({ p: { x: 1 } });
  expect([list(''), list('/p')]).toEqual([[], ['refused']]);
  merge({ p: 1 });
  expect([list(''), list('/p')]).toEqual([[], []]);
});

it('keeps the order of a list while another field is judged', async () => {
  const { root, judge, list, merge, count } = open(
    { p: either, s: number },
    { p: 1, s: 1 },
  );
  await judge('', at('/p/x', 'first'), at('/p', 'own'), at('/p/x', 'second'));
  const { errors } = root.find('/p')!;
  await judge('/s', at('/p', 'own'), at('/p/x', 'second'), at('/s'));
  const readHeard = count('/p', FieldNodeEventType.UpdateError);
  root.batch(() => (merge({ p: { x: 1 } }), merge({ p: 2 })));
  expect(list('/p')).toEqual(['first', 'own', 'second']);
  expect(root.find('/p')!.errors).toBe(errors);
  expect(readHeard()).toBe(0);
});

it('keeps the order of the list of a node above', async () => {
  const { root, judge, list, merge, count } = open({ p: either }, { p: 1 });
  await judge('', refused, at('', 'own'));
  const readHeard = count('', FieldNodeEventType.UpdateError);
  root.batch(() => (merge({ p: { x: 1 } }), merge({ p: 2 })));
  expect(list('')).toEqual(['refused', 'own']);
  expect(readHeard()).toBe(0);
});

it('is silent when a batch moves an error there and back', async () => {
  const { root, judge, count } = open(
    { r: { type: 'array', items: either } },
    { r: [{ x: 1 }] },
  );
  await judge('', at('/r/0/x'), at('/r/0/none'));
  const field = root.find('/r/0/x')!;
  const before = [field.errors, root.find('/r/0')!.unboundErrors, root.globalErrors];
  const readHeard = [
    count('/r/0/x', FieldNodeEventType.UpdateError),
    count('/r/0', FieldNodeEventType.UpdateUnboundError),
    count('', FieldNodeEventType.UpdateGlobalError),
  ];
  const rows = root.find('/r') as FieldNode & Record<string, any>;
  root.batch(() => (rows.insert(0, 1), rows.remove(0)));
  const after = [field.errors, root.find('/r/0')!.unboundErrors, root.globalErrors];
  expect(after.map((lists, index) => lists === before[index])).toEqual([true, true, true]);
  expect(readHeard.map((read) => read())).toEqual([0, 0, 0]);
});

const gated = { ...either, properties: { g: number, x: { ...number, controls: { active: '../g === 1' } } } };

it.each<[string, object, object, string, (root: FieldNode) => void, (root: FieldNode) => void]>([
  [
    'by a write',
    { p: gated },
    { p: { g: 1, x: 1 } },
    '/p',
    (root) => root.find('/p/g')?.setValue(0 as never),
    (root) => root.find('/p')?.setValue(1 as never),
  ],
  [
    'by an update of its item',
    { r: { type: 'array', items: gated } },
    { r: [{ g: 1, x: 1 }] },
    '/r/0',
    (root) => (root.find('/r') as any).update(0, { g: 0, x: 1 }),
    (root) => (root.find('/r') as any).update(0, 1),
  ],
  [
    'as items before it are added',
    { r: { type: 'array', items: gated } },
    { r: [{ g: 1, x: 1 }] },
    '/r/0',
    (root) =>
      root.batch(() => {
        (root.find('/r') as any).insert(0, 1);
        root.find('/r/1/g')?.setValue(0 as never);
      }),
    (root) => (root.find('/r') as any).update(1, 1),
  ],
])('ends the error of a field that leaves %s', async (_name, properties, value, path, hide, turn) => {
  const { root, judge } = open(properties, value);
  await judge('', at(path + '/x'));
  hide(root);
  expect(root.globalErrors).toEqual([]);
  turn(root);
  const messages: unknown[] = [];
  const visit = (node: FieldNode) => {
    messages.push(...node.errors, ...node.unboundErrors);
    node.children?.forEach(visit);
  };
  visit(root);
  expect(messages).toEqual([]);
});

it('starts a field that comes with no error, although one was known of its place', async () => {
  const { root, judge, list } = open({ p: gated }, { p: { g: 0 } });
  await judge('', at('/p/x'));
  root.find('/p/g')?.setValue(1 as never);
  expect([list('/p/x'), root.globalErrors]).toEqual([[], []]);
});

it('keeps the error of an item while an object stands in place of the list', async () => {
  const { root, judge, merge } = open(
    { p: { type: ['object', 'array'], properties: { x: number }, items: number } },
    { p: [1] },
  );
  await judge('', at('/p/0'));
  const read = () => [root.find('/p')?.unboundErrors.length, root.find('/p/0')?.errors.length];
  expect(read()).toEqual([0, 1]);
  merge({ p: { x: 1 } });
  // The position is declared, so it shows nowhere while it has no field.
  expect(read()).toEqual([0, undefined]);
  merge({ p: [2] });
  expect(read()).toEqual([0, 1]);
});

it('drops the answer to a value that is no longer there', async () => {
  const { judge, list, merge, delay } = open({ s: number }, { s: 1 });
  let finish = () => {};
  delay(new Promise<void>((resolve) => (finish = resolve)));
  const late = judge('/s', at('/s', 'late'));
  merge({ s: 2 });
  delay();
  await judge('/s', at('/s', 'now'));
  finish();
  await late;
  expect(list('/s')).toEqual(['now']);
});
