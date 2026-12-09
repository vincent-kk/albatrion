import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldNode,
  Form,
  FormErrorCode,
  type FormHandle,
  type JSONSchema,
  ValidationMode,
} from '../../index';
import { createRenderValidator } from '../helpers/createRenderValidator';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A recursive list whose every item is a list one field below the list that holds it. */
const schema = {
  $defs: { list: { type: 'array', items: { $ref: '#/$defs/list' } } },
  $ref: '#/$defs/list',
} satisfies JSONSchema;

/** One level of the recursive form's value; the innermost level is an empty list. */
type Link = Link[];

/**
 * Build supplied input whose innermost empty list sits `depth` fields below the root.
 * @param depth - Number of nested single-item lists, zero or more
 * @returns The nested value
 */
const chain = (depth: number): Link => {
  let value: Link = [];
  for (let level = 0; level < depth; level++) value = [value];
  return value;
};

/**
 * Render the recursive form with a validator that reads every level, in a layout without field inputs: the default
 * inputs nest React components per level, and React's recursive commit overflows the call stack about 190 levels
 * deep in jsdom, below the depth at which this test checks settlement, validation and publication.
 * @param defaultValue - Supplied input of the mount
 * @returns The form handle and the `onError` spy
 */
const mount = (defaultValue: Link) => {
  vi.stubGlobal('reportError', vi.fn());
  const onError = vi.fn();
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={defaultValue}
      validationMode={ValidationMode.OnChange}
      validatorFactory={createRenderValidator()}
      onError={onError}
    >
      <span />
    </Form>,
  );
  if (!ref.current) throw new Error('Expected a form handle');
  return { handle: ref.current, onError };
};

/**
 * Read the depth of the deepest published field.
 * @param handle - Mounted form handle
 * @returns The largest field depth below the root
 */
const deepestDepth = (handle: FormHandle): number => {
  let deepest = 0;
  handle.node?.visitSubtree((node: FieldNode) => {
    deepest = Math.max(deepest, node.depth);
  });
  return deepest;
};

it('mounts, writes, resets and reads input exactly 512 fields deep', () => {
  const { handle, onError } = mount(chain(512));
  expect(deepestDepth(handle)).toBe(512);
  expect(handle.getValue()).toEqual(chain(512));
  act(() => handle.setValue(chain(2)));
  expect(deepestDepth(handle)).toBe(2);
  act(() => handle.setValue(chain(512)));
  expect(deepestDepth(handle)).toBe(512);
  expect(handle.getValue()).toEqual(chain(512));
  act(() => handle.setValue(chain(2)));
  act(() => handle.reset());
  expect(deepestDepth(handle)).toBe(512);
  expect(handle.getValue()).toEqual(chain(512));
  expect(onError).not.toHaveBeenCalled();
});

it('refuses input 513 fields deep at the mount and at a write', () => {
  const mounted = mount(chain(513));
  expect(mounted.onError.mock.calls.map(([record]) => record.code)).toEqual([
    FormErrorCode.RecursiveShapeDiverged,
  ]);
  expect(deepestDepth(mounted.handle)).toBe(512);
  cleanup();
  const { handle } = mount(chain(2));
  let thrown: unknown;
  try {
    act(() => handle.setValue(chain(513)));
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toEqual(
    expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
  );
  expect(deepestDepth(handle)).toBe(512);
});
