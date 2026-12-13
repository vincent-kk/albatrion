// Facts the code check of the slice 6 design (review-design-changed-set-slice-6-opus.md) needs to
// see, each recorded on the present code so that a later product commit is judged by it:
// H1 fresh-but-equal members, M1 where the walk first meets an entry, a departure or a rank change,
// M3 the slot bindings of a not live occurrence, M4 a reading's context against its attachment's,
// M5 the journal's growth after the view started, M6 two occurrences at one slot.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointSlotBindings } from '../../settle/solve/utils/view/CheckpointSlotBindings';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { FINDING_FACTS } from './fixtures/fullWalk/findingPins';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { findings } from './fixtures/reviewFindings.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('code check findings on the present code', () => {

  it('M3: the bindings of a not live slot before and after an unrelated Solve', async () => {
    const installs: string[] = [];
    const answers: string[] = [];
    let bindings: CheckpointSlotBindings | undefined;
    let slot: string | undefined;
    const ask = (when: string) => {
      if (!bindings || slot === undefined) return;
      const source = bindings.readSource(slot);
      answers.push(`${when} get ${bindings.get(slot) ?? '-'} readSource ${source ? `#${source.instance ?? '-'}` : '-'}`);
    };
    const wrapped = CheckpointSlotBindings.prototype.installSource;
    CheckpointSlotBindings.prototype.installSource = function (target, source) {
      const result = wrapped.call(this, target, source);
      if (target === slot) installs.push(`install ${source ? `#${source.instance ?? '-'}` : 'withdrawal'} returns ${result}`);
      return result;
    };
    try {
      const { differences } = await observeFullWalk(findings.M3, {
        inspect: (call, label) => {
          slot ??= call.frames.find(({ pointer }) => pointer === '/o/b')?.slot;
          if (call.product?.instancesBySlot instanceof CheckpointSlotBindings) {
            ask(`${label} ended, the preceding Solve's bindings`);
            bindings = call.product.instancesBySlot;
            ask(`${label} after its view`);
          }
          answers.push(...installs.splice(0));
        },
        afterStep: (_, step) => {
          answers.push(...installs.splice(0));
          ask(`${step} after the operation`);
        },
      });
      expect(differences).toEqual([]);
    } finally {
      CheckpointSlotBindings.prototype.installSource = wrapped;
    }
    dumpObserved('M3', { slot, answers });
    expect({ slot, answers }).toEqual(FINDING_FACTS.M3);
  });

  it('M4: a reading and its inject carry one context object, in later Solves too', async () => {
    const lines: string[] = [];
    const { differences } = await observeFullWalk(createViewScenes()[4], {
      inspect: ({ input, product }, label) => {
        const previous = input.canonicalBindings?.previous?.fields;
        for (const inject of product!.view.injects) {
          const reading = product!.view.fields.get(inject.rule.instance);
          lines.push(`${label} ${inject.context.dataPath} kept ${previous?.get(inject.rule.instance) === reading} context ${reading?.context === inject.context}`);
        }
      },
    });
    expect(differences).toEqual([]);
    dumpObserved('M4', lines);
    expect(lines).toEqual(FINDING_FACTS.M4);
  });
});
