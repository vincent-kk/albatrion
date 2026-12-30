import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, FieldNodeEventType } from '@/schema-form/core/surface';

/** A field that stays live while the type of its node changes is the same field, so its errors and its state go on. */

const while1 = (name: string, properties: object) => ({
  controls: { active: `./${name} === 1` },
  properties,
});
const object = (properties: object) => ({ type: 'object', properties });
const issue = { dataPath: '/s', message: 'X' };
const below = { dataPath: '/s/x', message: 'Below' };
const state = { touched: true, edited: true };

const open = (properties: object, defaultValue: unknown, ...allOf: object[]) =>
  nodeFromJSONSchema({
    jsonSchema: { ...object({ a: { type: 'number' }, ...properties }), allOf },
    defaultValue,
  } as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
const set = (root: FieldNode, path: string, value: unknown) =>
  root.find(path)!.setValue(value);

/** `s` is a number or a text while `a` is 1, else a number. */
const openNumber = (a = 1) =>
  open(
    {},
    { a, s: 5 },
    while1('a', { s: { type: ['number', 'string'] } }),
    { controls: { active: './a !== 1' }, properties: { s: { type: 'number' } } },
  );

describe('a field whose node changes its type', () => {
  it('keeps its error and its state, and lets them go later', () => {
    const root = openNumber();
    const former = root.find('/s')!;
    former.setExternalErrors([issue]);
    former.setState(state);
    const listener = vi.fn();
    root.subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateGlobalError) listener();
    });
    set(root, '/a', 0);
    const field = root.find('/s')!;
    expect(field).not.toBe(former);
    expect(field.type).not.toBe(former.type);
    expect([field.errors, root.globalErrors]).toEqual([[issue], [issue]]);
    expect([field.state, root.globalState]).toEqual([state, state]);
    expect(listener).not.toHaveBeenCalled();
    field.clearExternalErrors();
    field.setState({ touched: false, edited: false });
    expect(root.globalErrors).toEqual([]);
    expect(root.globalState).toEqual({});
  });

  it('leaves the reads of the former reference as they were', () => {
    const root = openNumber();
    const former = root.find('/s')!;
    former.setExternalErrors([issue]);
    former.setState(state);
    set(root, '/a', 0);
    root.find('/s')!.clearExternalErrors();
    root.find('/s')!.setState({ touched: false });
    expect([former.errors, former.state]).toEqual([[issue], state]);
    former.setExternalErrors([]);
    former.setState({ edited: false });
    expect(root.find('/s')!.state).toEqual({ ...state, touched: false });
  });

  it('counts a state that a batch gives before and after the change once', () => {
    const root = openNumber();
    root.batch(() => {
      root.find('/s')!.setState({ touched: true });
      set(root, '/a', 0);
      root.find('/s')!.setState({ edited: true });
      set(root, '/a', 1);
      set(root, '/a', 0);
    });
    expect(root.find('/s')!.state).toEqual(state);
    expect(root.globalState).toEqual(state);
    root.find('/s')!.setState({ touched: false, edited: false });
    expect(root.globalState).toEqual({});
  });

  /** `s` is an object with `x` while `a` is 1, else a text. */
  const openObject = () =>
    open(
      {},
      { a: 1, s: { x: 1 } },
      while1('a', { s: object({ x: { type: 'number' } }) }),
      { controls: { active: './a !== 1' }, properties: { s: { type: 'string' } } },
    );

  it('loses the error and the state of a child that the new type does not have', () => {
    const root = openObject();
    root.find('/s')!.setExternalErrors([issue]);
    root.find('/s/x')!.setExternalErrors([below]);
    root.find('/s/x')!.setState(state);
    set(root, '/a', 0);
    expect(root.find('/s')!.errors).toEqual([issue]);
    expect(root.globalErrors).toEqual([issue]);
    expect(root.globalState).toEqual({});
    set(root, '/a', 1);
    expect(root.find('/s/x')!.errors).toEqual([]);
    expect(root.find('/s/x')!.state).toEqual({});
    expect(root.globalErrors).toEqual([issue]);
  });

  it('starts anew when it left and came back', () => {
    const root = open({}, { a: 1, s: 'a' }, while1('a', { s: { type: 'string' } }));
    root.find('/s')!.setExternalErrors([issue]);
    root.find('/s')!.setState(state);
    root.batch(() => {
      set(root, '/a', 0);
      set(root, '/a', 1);
    });
    expect(root.find('/s')!.errors).toEqual([]);
    expect(root.find('/s')!.state).toEqual({});
    expect([root.globalErrors, root.globalState]).toEqual([[], {}]);
  });

  it('keeps its error and loses its state when a reset changes the type, as in any reset', () => {
    const root = openNumber(0);
    set(root, '/a', 1);
    const former = root.find('/s')!;
    root.find('/s')!.setExternalErrors([issue]);
    root.find('/s')!.setState(state);
    root.resetSubtree();
    expect(root.find('/s')).not.toBe(former);
    expect(root.find('/s')!.errors).toEqual([issue]);
    expect(root.find('/s')!.state).toEqual({});
  });
});
