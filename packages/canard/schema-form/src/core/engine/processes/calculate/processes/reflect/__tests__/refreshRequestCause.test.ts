import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import {
  FieldNodeEventType,
  FieldNodeRequestType,
  readFieldNodeRefreshCause,
} from '../../../../../structures/record';
import { WriteOption } from '../../../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchMount,
  dispatchRequest,
  dispatchSetValue,
  dispatchWriteInput,
  subscribeFieldNode,
} from '../../../../dispatch';

it.each(['own', 'mixed', 'other-reaction', 'command'])(
  'delivers the original request cause for %s',
  (scenario) => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        text: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) =>
              value === 'abㅎ'
                ? {
                    '.': 'ABㅎ',
                    ...(scenario === 'other-reaction' && {
                      '../peer': 'trigger',
                    }),
                  }
                : {},
          },
        },
        peer: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) =>
              value === 'trigger' ? { '../text': 'PEER' } : {},
          },
        },
      },
    });
    dispatchMount(root, { text: 'AB', peer: 'idle' });
    const node = root.__childrenByName__?.text;
    if (!node) throw new Error('Expected a live text field');
    const causes = vi.fn();
    const unsubscribe = subscribeFieldNode(node, (event) => {
      if (event.type & FieldNodeEventType.RequestRefresh)
        causes(readFieldNodeRefreshCause(event)?.lifetime ?? null);
    });
    const lifetime = { active: true };
    dispatchBatch(node, () => {
      dispatchWriteInput(node, 'abㅎ', WriteOption.Overwrite, lifetime);
      if (scenario === 'mixed') dispatchSetValue(node, 'other');
      if (scenario === 'command')
        dispatchRequest(node, FieldNodeRequestType.Refresh);
    });
    expect(node.__value__).toBe(
      scenario === 'mixed'
        ? 'other'
        : scenario === 'other-reaction'
          ? 'PEER'
          : 'ABㅎ',
    );
    expect(causes.mock.calls.map(([cause]) => cause)).toEqual(
      scenario === 'command'
        ? [null, null]
        : [scenario === 'own' ? lifetime : null],
    );
    unsubscribe();
  },
);

it('treats derivation on the emitting field as own and a caller write as other', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      text: {
        type: 'string',
        controls: { derived: 'String((/text) ?? "").toUpperCase()' },
      },
    },
  });
  dispatchMount(root, { text: 'AB' });
  const node = root.__childrenByName__?.text;
  if (!node) throw new Error('Expected a live text field');
  const causes = vi.fn();
  const unsubscribe = subscribeFieldNode(node, (event) => {
    if (event.type & FieldNodeEventType.RequestRefresh)
      causes(readFieldNodeRefreshCause(event)?.lifetime ?? null);
  });
  const lifetime = { active: true };
  dispatchWriteInput(node, 'ABc', WriteOption.Overwrite, lifetime);
  expect(node.__value__).toBe('ABC');
  dispatchSetValue(node, 'caller');
  expect(node.__value__).toBe('CALLER');
  expect(causes.mock.calls.map(([cause]) => cause)).toEqual([lifetime, null]);
  unsubscribe();
});
