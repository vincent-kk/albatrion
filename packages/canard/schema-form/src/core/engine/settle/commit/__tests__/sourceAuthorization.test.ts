import { expect, it, vi } from 'vitest';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { operation as settle } from '../../operation/operation';
import type { CommitChanges } from '../../types/commit';
import { callerWrite } from '../../utils/writes/callerWrite';
import { createSettlementState } from '../../operation/utils/state/createSettlementState';
import * as commitModule from '../commit';

it('only commit rules can edit sources during commit', () => {
  const schema = {
    type: 'object',
    properties: {
      phase: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value === 1
              ? { '/phase': 2 }
              : value === 2
                ? { '/temporary': 'middle', '/phase': 3 }
                : undefined,
        },
      },
      departing: {
        type: 'string',
        controls: { active: '../phase === 0', unsetOnInactive: true },
      },
      temporary: {
        type: 'string',
        controls: { active: '../phase === 2' },
      },
      list: { type: 'array', items: { type: 'number' } },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const edits: Array<Extract<CommitChanges, { kind: 'solved' }>['sources'][number]> = [];
  const implementation = commitModule.commit;
  const observe = vi.spyOn(commitModule, 'commit').mockImplementation(
    (input, publish) => implementation(input, (changes) => {
      if (input.kind === 'solved' && changes.kind === 'solved')
        for (const edit of changes.sources) {
          const { instance, slot, value, path } = edit.source;
          const name = joinPointer(path.map(String));
          if (edit.reason === 'restoreCallerSource') {
            expect(edit.source).toEqual(input.callerSources.get(slot));
            const priorInstance = input.sources.get(slot)?.instance;
            expect(priorInstance).toBeDefined();
            if (priorInstance === undefined) throw Error('Missing transient lifetime');
            expect(input.baseline.fields.has(priorInstance)).toBe(false);
            expect(input.solved.fields.has(priorInstance)).toBe(false);
            expect(input.completedLiveInstances.has(priorInstance)).toBe(true);
          } else if (edit.reason === 'departure') {
            if (instance === undefined) throw Error('Missing departed lifetime');
            expect(input.baseline.fields.get(instance)?.departure.unsetOnInactive).toBe(true);
            expect(input.solved.fields.has(instance)).toBe(false);
            expect(value).toBeUndefined();
          } else {
            expect(name).toBe('/list/0');
            expect(input.sources.get(slot)?.value).toBeUndefined();
            expect(value).toBeNull();
          }
          edits.push(edit);
        }
      publish(changes);
    }),
  );
  try {
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: { phase: 0, departing: 'clear', temporary: 'caller', list: [undefined] },
      option: WriteOption.None,
    });
    settle(state, {
      kind: 'write',
      write: callerWrite({ path: ['phase'] }, 1, WriteOption.None),
    });
    expect(edits.map(({ source, reason }) => [source.path.join('/'), reason])).toEqual([
      ['list/0', 'emptyItem'],
      ['temporary', 'restoreCallerSource'],
      ['departing', 'departure'],
    ]);
  } finally {
    observe.mockRestore();
  }
});
