import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchContextChange, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import {
  presenceCousinSchema,
  presenceGapSchemas,
  presenceHost,
  presenceRelocatedSchema,
  presenceStateSchema,
} from './fixtures/presenceReaderCases';
import { mountPresenceTree } from './helpers/mountPresenceTree';
import { observePresenceTree } from './helpers/observePresenceTree';

describe('presence readers', () => {
  it('oneOf and property readers agree with fresh mounts with and without defaults', () => {
    for (const oneOf of [false, true])
      for (const withDefault of [false, true]) {
        const schema: BlueprintSchema = {
          type: 'object',
          properties: {
            h: presenceHost(withDefault),
            ...(!oneOf
              ? {
                  z: {
                    type: 'string',
                    controls: { active: "../h/c === 'x'" },
                  },
                }
              : {}),
          },
          ...(oneOf
            ? {
                oneOf: [
                  {
                    controls: { active: "./h/c === 'x'" },
                    properties: { z: { type: 'string' } },
                  },
                ],
              }
            : {}),
        };
        for (const start of ['on', 'off']) {
          const root = mountPresenceTree(schema, { h: { t: start, c: 'x' } });
          for (const presence of [start === 'on' ? 'off' : 'on', start]) {
            dispatchSetValue(getDispatchNode(root, 'h', 't'), presence);
            expect(observePresenceTree(root)).toEqual(
              observePresenceTree(
                mountPresenceTree(schema, { h: { t: presence, c: 'x' } }),
              ),
            );
          }
        }
      }
  });

  it('non-root, array, visible and ancestor readers follow both directions', () => {
    for (const shape of ['nested', 'array', 'visible', 'ancestor', 'derived']) {
      const schema: BlueprintSchema =
        shape === 'nested'
          ? {
              type: 'object',
              properties: {
                a: {
                  type: 'object',
                  properties: {
                    h: presenceHost(),
                    z: {
                      type: 'string',
                      controls: { active: "../h/c === 'x'" },
                    },
                  },
                },
              },
            }
          : shape === 'array'
            ? {
                type: 'object',
                properties: {
                  list: { type: 'array', items: presenceHost() },
                  z: {
                    type: 'string',
                    controls: { active: "../list/0/c === 'x'" },
                  },
                },
              }
            : {
                type: 'object',
                properties: {
                  h: presenceHost(),
                  z: {
                    type: 'string',
                    default: 'Z',
                    controls:
                      shape === 'visible'
                        ? { visible: "../h/c === 'x'" }
                        : shape === 'derived'
                          ? { derived: '../h/c' }
                          : { active: "(../h).c === 'x'" },
                  },
                },
              };
      const value = (t: string) =>
        shape === 'nested'
          ? { a: { h: { t, c: 'x' } } }
          : shape === 'array'
            ? { list: [{ t, c: 'x' }] }
            : { h: { t, c: 'x' } };
      for (const start of ['on', 'off']) {
        const root = mountPresenceTree(schema, value(start));
        for (const presence of [start === 'on' ? 'off' : 'on', start]) {
          dispatchSetValue(
            getDispatchNode(
              root,
              ...(shape === 'nested'
                ? ['a', 'h', 't']
                : shape === 'array'
                  ? ['list', '0', 't']
                  : ['h', 't']),
            ),
            presence,
          );
          const input = value(presence);
          let fresh = mountPresenceTree(schema, input);
          if (shape === 'derived') {
            const history = presence === 'off' || start === 'on' ? 'x' : 'Z';
            expect(getDispatchNode(fresh, 'z').__outputValue__).toBe('Z');
            expect(getDispatchNode(root, 'z').__outputValue__).toBe(history);
            fresh = mountPresenceTree(schema, { ...input, z: history });
          }
          expect(observePresenceTree(root)).toEqual(observePresenceTree(fresh));
        }
      }
    }
  });

  it('same-host relocated readers follow presence changes', () => {
    const value = (value: string) => ({
      current: { value, primer: 'ready' },
    });
    const root = mountPresenceTree(presenceRelocatedSchema, value('idle'));
    for (const next of ['in-progress', 'idle', 'in-progress']) {
      dispatchSetValue(getDispatchNode(root, 'current', 'value'), next);
      expect(observePresenceTree(root)).toEqual(
        observePresenceTree(
          mountPresenceTree(presenceRelocatedSchema, value(next)),
        ),
      );
    }
  });

  it('late cousin exists on a fresh mount and after an update', () => {
    const value = (mode: string) => ({
      mode,
      p: { child: 'P' },
      later: true,
    });
    const root = mountPresenceTree(presenceCousinSchema, value('y'));
    dispatchSetValue(getDispatchNode(root, 'mode'), 'x');
    // The loaded name was an undeclared key, which goes when its field appears.
    expect(getDispatchNode(root, 'later').__value__).toBeUndefined();
    expect(
      getDispatchNode(root, 'p').__childrenByName__?.child,
    ).toBeUndefined();
    dispatchSetValue(getDispatchNode(root, 'later'), true);
    const fresh = mountPresenceTree(presenceCousinSchema, value('x'));
    expect(getDispatchNode(root, 'p', 'child').__outputValue__).toEqual('P');
    expect(getDispatchNode(fresh, 'p', 'child').__outputValue__).toEqual('P');
    expect(observePresenceTree(root)).toEqual(observePresenceTree(fresh));
  });

  it('retains registration across both prior-child and entered-child gaps', () => {
    for (const schema of presenceGapSchemas) {
      const value = (t: string) => ({
        h: { t, c: 'C', n: 'N', d: 'D', e: 'E', f: 'F' },
      });
      const root = mountPresenceTree(schema, value('off'));
      for (const presence of ['on', 'off', 'on']) {
        dispatchSetValue(getDispatchNode(root, 'h', 't'), presence);
        expect(observePresenceTree(root)).toEqual(
          observePresenceTree(mountPresenceTree(schema, value(presence))),
        );
      }
    }
  });

  it('state-key ancestor readers evaluate the final emitted tree', () => {
    const value = (k: number) => ({ k, h: { p: 'P' } });
    const root = mountPresenceTree(presenceStateSchema, value(1));
    for (const key of [2, 1]) {
      dispatchSetValue(getDispatchNode(root, 'k'), key);
      expect(observePresenceTree(root)).toEqual(
        observePresenceTree(mountPresenceTree(presenceStateSchema, value(key))),
      );
    }
  });

  it('setContext presence changes re-evaluate other gates in both directions', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        h: {
          type: 'object',
          properties: {
            c: { type: 'string', controls: { active: '(@).on === true' } },
          },
        },
        z: {
          type: 'string',
          default: 'Z',
          controls: { active: "../h/c === 'x'" },
        },
      },
    };
    const value = { h: { c: 'x' } };
    for (const start of [true, false]) {
      const root = mountPresenceTree(schema, value, { on: start });
      for (const on of [!start, start]) {
        dispatchContextChange(root, { on });
        expect(observePresenceTree(root)).toEqual(
          observePresenceTree(mountPresenceTree(schema, value, { on })),
        );
      }
    }
  });
});
