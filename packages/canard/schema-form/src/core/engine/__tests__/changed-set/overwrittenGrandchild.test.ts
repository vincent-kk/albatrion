// Contract review of slice 6 S3b, claim 3 (finding M2): a container overwritten while its own applied
// result is not a formula (a derived value held because its inputs did not change, or an initial hold
// of a load scope: evaluateDerived.ts), with a child object and a grandchild that has its own derived
// value. projectField.ts gives such a container no formula origin, so its children are not supplied
// by a formula and a grandchild's page may be reused and unnamed, while the full walk hands
// isOverwritten down to it. Per Solve: the premise (the container's origin, the ancestors that pushed
// an advance with a value, whether the product walk reached the grandchild and with which flag), the
// derived advances of both walks, the journal sizes at the end of each walk, and judge W.
import { describe, expect, it, vi } from 'vitest';

import type { ProjectedField } from '../../settle/solve/types/projectedField';
import type { InstanceId } from '../../settle/types/address';
import { GRANDCHILD_PINS } from './fixtures/claims/grandchildPins';
import { type PresenceStart, readPresenceStart } from './fixtures/claims/observePresence';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import type { ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** One Solve of a scene. */
interface GrandchildSolve {
  label: string;
  /** `<pointer> origin <formula|none> supplied <b>` of the container. */
  container: string;
  /** Pointers whose frozen derived advance carries a value. */
  frozenValueAdvances: string[];
  productValueAdvances: string[];
  /** `reached overwritten <b>` or `not reached` for the grandchild in the product walk. */
  grandchild: string;
  /** `<pointer> computed|registered|unnamed` at the view's start, for the child and the grandchild. */
  named: string[];
  journal: string;
}

/** Find the occurrence at a pointer in a projected tree. */
function findField(root: ProjectedField, pointer: string): ProjectedField | undefined {
  const stack = [root];
  for (let field = stack.pop(); field; field = stack.pop()) {
    if (field.pointer === pointer) return field;
    stack.push(...field.children);
  }
  return undefined;
}

/** Read one view call. */
function readSolve(
  call: ViewCall,
  label: string,
  start: PresenceStart,
  container: string,
  grandchild: string,
): GrandchildSolve {
  const pointerOf = (instance: InstanceId) => {
    const reading =
      call.frozen!.view.fields.get(instance) ??
      call.input.canonicalBindings?.previous?.fields.get(instance);
    return reading ? readPointer(reading) : `#${instance}`;
  };
  const valueAdvances = (advances: readonly { instance: InstanceId }[]) =>
    advances.filter((advance) => 'value' in advance).map(({ instance }) => pointerOf(instance)).sort();
  const field = findField(call.solution.root, container);
  const frame = call.frames.find(({ pointer }) => pointer === grandchild);
  return {
    label,
    container: field
      ? `${container} origin ${field.origin ? 'formula' : 'none'} supplied ${field.isSuppliedByFormula}`
      : `${container} absent`,
    frozenValueAdvances: valueAdvances(call.frozen!.derivedAdvance),
    productValueAdvances: valueAdvances(call.product!.derivedAdvance),
    grandchild: frame ? `reached overwritten ${frame.isOverwritten}` : 'not reached',
    named: [grandchild.slice(0, grandchild.lastIndexOf('/')), grandchild].map(
      (pointer) =>
        `${pointer} ${start.computed.has(pointer) ? 'computed' : start.named.has(pointer) ? 'registered' : 'unnamed'}`,
    ),
    journal: `product end ${JSON.stringify(call.journalAtProductEnd)} frozen end ${JSON.stringify(call.journalAtFrozenEnd)}`,
  };
}

/** A grandchild object d { e } below the container c, e derived from k. */
const grandchildBranch = {
  type: 'object',
  properties: {
    d: {
      type: 'object',
      properties: {
        e: { type: 'number', controls: { derived: '../../../../k + 10' } },
        f: { type: 'number' },
      },
    },
  },
} as const;

const scenes: Readonly<Record<string, { scene: CorpusScene; container: string; grandchild: string }>> = {
  G1: {
    container: '/a/c',
    grandchild: '/a/c/d/e',
    scene: {
      name: 'G1 a formula container /a over a container /c whose own derived value is held',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              y: { type: 'number' },
              k: { type: 'number' },
              x: { type: 'number' },
              a: {
                type: 'object',
                controls: { derived: '../y > 0 ? ({ c: { d: { e: 5, f: 1 } } }) : ({ c: { d: { e: 6, f: 0 } } })' },
                properties: {
                  c: {
                    ...grandchildBranch,
                    controls: { derived: '../../k > 0 ? ({ d: { e: 1, f: 2 } }) : ({ d: { e: 2, f: 3 } })' },
                  },
                },
              },
            },
          },
          { y: 0, k: 0, x: 0 },
        ),
      steps: [writeAt('/y', 1), writeAt('/x', 1), writeAt('/k', 1), writeAt('/y', 0), writeAt('/a/c/d/f', 7), writeAt('/x', 2)],
    },
  },
  G4: {
    container: '/a/c',
    grandchild: '/a/c/d/m/e',
    scene: {
      name: 'G4 G1 with the derived member one object deeper, below an object with a plain sibling',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              y: { type: 'number' },
              k: { type: 'number' },
              x: { type: 'number' },
              a: {
                type: 'object',
                controls: { derived: '../y > 0 ? ({ c: { d: { m: { e: 5 }, f: 1 } } }) : ({ c: { d: { m: { e: 6 }, f: 0 } } })' },
                properties: {
                  c: {
                    type: 'object',
                    controls: { derived: '../../k > 0 ? ({ d: { m: { e: 1 }, f: 2 } }) : ({ d: { m: { e: 2 }, f: 3 } })' },
                    properties: {
                      d: {
                        type: 'object',
                        properties: {
                          m: {
                            type: 'object',
                            properties: { e: { type: 'number', controls: { derived: '../../../../../k + 10' } } },
                          },
                          f: { type: 'number' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          { y: 0, k: 0, x: 0 },
        ),
      steps: [writeAt('/y', 1), writeAt('/x', 1), writeAt('/a/c/d/f', 7), writeAt('/y', 0), writeAt('/k', 1), writeAt('/y', 1)],
    },
  },
  G2: {
    container: '/a/c',
    grandchild: '/a/c/d/e',
    scene: {
      name: 'G2 a gated branch /a opens; its container /c has a default and a derived value (initial hold)',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              k: { type: 'number' },
              x: { type: 'number' },
              a: {
                type: 'object',
                controls: { active: '../on' },
                properties: {
                  c: {
                    ...grandchildBranch,
                    default: { d: { e: 9, f: 9 } },
                    controls: { derived: '../../k > 0 ? ({ d: { e: 1, f: 2 } }) : undefined' },
                  },
                },
              },
            },
          },
          { on: false, k: 0, x: 0 },
        ),
      steps: [writeAt('/on', true), writeAt('/x', 1), writeAt('/k', 1), writeAt('/on', false), writeAt('/on', true), writeAt('/x', 2)],
    },
  },
  G3: {
    container: '/c',
    grandchild: '/c/d/e',
    scene: {
      name: 'G3 a container /c with a default and a derived value at the root, reset and rewritten',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              k: { type: 'number' },
              x: { type: 'number' },
              c: {
                type: 'object',
                default: { d: { e: 9, f: 9 } },
                controls: { derived: '../k > 0 ? ({ d: { e: 1, f: 2 } }) : undefined' },
                properties: {
                  d: {
                    type: 'object',
                    properties: {
                      e: { type: 'number', controls: { derived: '../../../k + 10' } },
                      f: { type: 'number' },
                    },
                  },
                },
              },
            },
          },
          { k: 0, x: 0 },
        ),
      steps: [
        writeAt('/x', 1),
        writeAt('/c/d/f', 4),
        ['/c resetSubtree()', (root) => root.find('/c')!.resetSubtree!()],
        writeAt('/k', 1),
        writeAt('/k', 0),
        writeAt('/x', 2),
      ],
    },
  },
};

describe('claim 3: a container overwritten by an applied result that is not a formula, with a derived grandchild', () => {
  it.each(Object.keys(scenes))('%s', async (key) => {
    const { scene, container, grandchild } = scenes[key];
    const solves: GrandchildSolve[] = [];
    let start: PresenceStart | undefined;
    const { differences } = await observeFullWalk(scene, {
      onViewStart: (call) => {
        start = readPresenceStart(call);
      },
      inspect: (call, label) => solves.push(readSolve(call, label, start!, container, grandchild)),
    });
    const observed = { w: differences, solves };
    dumpObserved(`grandchild ${key}`, observed);
    expect(observed).toEqual(GRANDCHILD_PINS[key]);
  });
});
