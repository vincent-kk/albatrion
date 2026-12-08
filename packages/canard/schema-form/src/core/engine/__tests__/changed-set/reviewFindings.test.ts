// Facts the code check of the slice 6 design (review-design-changed-set-slice-6-opus.md) needs to
// see, each recorded on the present code so that a later product commit is judged by it:
// H1 fresh-but-equal members, M1 where the walk first meets an entry, a departure or a rank change,
// M3 the slot bindings of a not live occurrence, M4 a reading's context against its attachment's,
// M5 the journal's growth after the view started, M6 two occurrences at one slot.
import { describe, expect, it, vi } from 'vitest';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { CheckpointSlotBindings } from '../../settle/solve/utils/view/CheckpointSlotBindings';
import type { InstanceId } from '../../settle/types/address';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import type { CorpusScene } from './fixtures/corpus/types';
import { type MemberCounts, countFreshMembers } from './fixtures/fullWalk/countFreshMembers';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { FINDING_FACTS } from './fixtures/fullWalk/findingPins';
import {
  type ViewCall,
  disarmFullWalkProbe,
  fullWalkProbe,
} from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { readProductFlagEvaluations } from './fixtures/fullWalk/readProductFlagEvaluations';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

const corpus = createCorpus();
const findings = createFindingScenes();

/** Count H1's members over every held Solve of a scene. */
async function countScene(scene: CorpusScene, counts: MemberCounts) {
  const { differences } = await observeFullWalk(scene, {
    inspect: ({ input, product }) => {
      const previous = input.canonicalBindings?.previous?.fields;
      if (!previous || !product) return;
      for (const [instance, reading] of product.view.fields) {
        const before = previous.get(instance);
        if (before) countFreshMembers(counts, before, reading);
      }
    },
  });
  expect(differences).toEqual([]);
}

describe('code check findings on the present code', () => {
  it('H1: members a visit builds anew with equal content, on scene 7.9 and on K', async () => {
    const scene: MemberCounts = {};
    await countScene(findings.H1, scene);
    const onK: MemberCounts = {};
    for (const corpusScene of corpus) await countScene(corpusScene, onK);
    const observed = { scene: sortKeys(scene), K: sortKeys(onK) };
    dumpObserved('H1', observed);
    expect(observed).toEqual(FINDING_FACTS.H1);
  });

  it('M1: where the walk first meets an entry, a departure or a rank change, on K', async () => {
    const lines: string[] = [];
    for (const scene of corpus) {
      const { differences } = await observeFullWalk(scene, {
        inspect: (call, label) => {
          const line = readFirstChange(call);
          if (line) lines.push(`${scene.name} ${label} ${line}`);
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('M1', lines);
    expect(lines).toEqual(FINDING_FACTS.M1);
  });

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

  it('M5: the journal grows after the view starts, by reader, on K', async () => {
    const totals: Record<string, number> = {};
    const add = (name: string, value: number) => {
      if (value !== 0) totals[name] = (totals[name] ?? 0) + value;
    };
    for (const scene of corpus) {
      const calls: ViewCall[] = [];
      fullWalkProbe.runsFrozenWalk = false;
      fullWalkProbe.lateGrowth = new Map();
      fullWalkProbe.onViewStart = () => fullWalkProbe.lateGrowth?.clear();
      fullWalkProbe.onView = (call) => {
        calls.push(call);
        const growth = fullWalkProbe.lateGrowth!;
        add('solves', 1);
        add('inside the view', call.journalAtProductEnd!.computed - call.journalAtStart.computed);
        for (const [name, value] of growth) add(name, value);
        Object.assign(call, { lateGrowth: new Map(growth) });
      };
      try {
        await runScene(scene, () => {}, () => {
          for (const call of calls.splice(0))
            add('after the view, until the step settled', (call.journal?.computed.size ?? 0) - call.journalAtProductEnd!.computed);
        });
      } finally {
        fullWalkProbe.lateGrowth = undefined;
        disarmFullWalkProbe();
      }
    }
    dumpObserved('M5', totals);
    expect(totals).toEqual(FINDING_FACTS.M5);
  });

  it('M6: what the slot bindings answer while two occurrences share a slot, on K and two unions', async () => {
    const lines: string[] = [];
    for (const scene of [findings.M6, findings.M6b, ...corpus, ...createViewScenes()]) {
      const { differences } = await observeFullWalk(scene, {
        inspect: ({ frames }, label) => {
          const slots = new Map<string, number>();
          for (const { slot } of frames) slots.set(slot, (slots.get(slot) ?? 0) + 1);
          for (const frame of frames)
            if ((slots.get(frame.slot) ?? 0) > 1)
              lines.push(`${scene.name} ${label} ${frame.pointer} ${frame.isLive ? 'live' : 'not live'} slot ${frame.slot} answers ${frame.bindingAtTake ?? '-'}`);
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('M6', lines);
    expect(lines).toEqual(FINDING_FACTS.M6);
  });
});

/** Order a count table by member name. */
function sortKeys(counts: MemberCounts): MemberCounts {
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * For a Solve with a held view where an occurrence enters, departs or changes rank: the frame of
 * the first such occurrence against the first allocation, the first publication (a live frame)
 * and the first flag host. A departure has no frame; it is met when the walk closes.
 */
function readFirstChange(call: ViewCall): string | undefined {
  const { input, product, frames } = call;
  const previous = input.canonicalBindings?.previous?.fields;
  if (!previous || !product) return undefined;
  const fields = product.view.fields;
  const changed = new Map<string, string>();
  for (const [instance, reading] of fields) {
    const before = previous.get(instance);
    if (!before) changed.set(readPointer(reading), 'enters');
    else if (JSON.stringify(before.rank) !== JSON.stringify(reading.rank)) changed.set(readPointer(reading), 'changes rank');
  }
  const departed = [...previous.keys()].filter((instance: InstanceId) => !fields.has(instance));
  if (changed.size === 0 && departed.length === 0) return undefined;
  const created = new Set(
    product.lineageAdvances.flatMap((advance) =>
      advance.kind === 'created' ? [joinPointer(advance.instance.source.path.map(String))] : []),
  );
  const flagHosts = new Set(
    readProductFlagEvaluations(call, product).flatMap(({ instance }) => {
      const reading = fields.get(instance);
      return reading ? [readPointer(reading)] : [];
    }),
  );
  const at = (test: (pointer: string, isLive: boolean) => boolean) => {
    const index = frames.findIndex(({ pointer, isLive }) => test(pointer, isLive));
    return index < 0 ? '-' : String(index);
  };
  const first = frames.findIndex(({ pointer }) => changed.has(pointer));
  const kind = first < 0 ? `departs ${departed.length}` : `${changed.get(frames[first].pointer)} ${frames[first].pointer}`;
  return `${kind} at frame ${first < 0 ? 'close' : first} of ${frames.length}; first allocation ${at((pointer) => created.has(pointer))}, publication ${at((_, isLive) => isLive)}, flag host ${at((pointer) => flagHosts.has(pointer))}`;
}
