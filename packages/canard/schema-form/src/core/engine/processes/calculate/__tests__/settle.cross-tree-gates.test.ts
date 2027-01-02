import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

/**
 * Build a form with a child that reads a root field admitted by the mode.
 * @param gateParent - Whether the mode also controls the child's parent.
 * @returns A form with both dependencies declared outside the child.
 */
function crossTreeSchema(gateParent = false) {
  return {
    type: 'object',
    properties: {
      mode: { type: 'string' },
      p: {
        type: 'object',
        ...(gateParent ? { controls: { active: '../mode === "x"' } } : {}),
        properties: {
          child: {
            type: 'string',
            controls: { active: '#/later === true' },
          },
        },
      },
    },
    allOf: [
      {
        controls: { active: './mode === "x"' },
        properties: { later: { type: 'boolean' } },
      },
    ],
  };
}

it('admits a nested child when an already present root field receives a value', () => {
  const tree = mountPublicTree(crossTreeSchema(), {
    mode: 'x',
    p: { child: 'P' },
  });
  expect(tree.root.find('/p/child')).toBeNull();
  tree.at('/later').setValue(true);
  expect(tree.root.outputValue).toEqual({
    mode: 'x',
    later: true,
    p: { child: 'P' },
  });
});

it('admits a reader when a sibling gate publishes its retained dependency', () => {
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: {
        X: {
          type: 'object',
          properties: {
            current: {
              type: 'object',
              properties: {
                b: { type: 'string' },
                a: {
                  type: 'string',
                  controls: { active: '(#/X)?.current?.b === "B"' },
                },
                reader: {
                  type: 'string',
                  controls: { active: '(#/X)?.current?.a === "A"' },
                },
              },
            },
          },
        },
      },
    },
    { X: { current: { b: 'no', a: 'A' } } },
  );
  expect(tree.root.find('/X/current/reader')).toBeNull();
  tree.at('/X/current/b').setValue('B');
  expect(tree.root.find('/X/current/reader')?.path).toBe('/X/current/reader');
  expect(tree.root.outputValue).toEqual({ X: { current: { b: 'B', a: 'A' } } });
});

it.each([false, true])(
  'drops the key an unapplied fragment left undeclared once the fragment applies, unlike a fresh load, with parent gate %s',
  (gateParent) => {
    const schema = crossTreeSchema(gateParent);
    const input = { p: { child: 'P' }, later: true };
    const mounted = mountPublicTree(schema, { ...input, mode: 'x' });
    const written = mountPublicTree(schema, { ...input, mode: 'y' });
    // Without a parent gate, the child reads the undeclared key its condition names.
    expect(written.root.find('/p/child')?.value).toBe(
      gateParent ? undefined : 'P',
    );
    written.at('/mode').setValue('x');
    expect(written.root.outputValue).toEqual({ mode: 'x' });
    expect(mounted.root.outputValue).toEqual({ ...input, mode: 'x' });
  },
);
