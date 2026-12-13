import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { mountForm } from './mountForm';
import type { CorpusScene } from './types';
import { writeAt } from './writeAt';

/**
 * Scene 5's form: three `visible` flags authored c, a, b (path order a, b, c), a flag the owner
 * `o` declares for its child `m` through `controls.fields`, and one `resetInteraction` at `r`.
 * Every control calls `@.probe(k)`, which appends k to the log; host ranks give c, a, b, o/m, r.
 * @param log - Receives each probe argument in call order
 * @returns The scene with an unrelated write and a context change after its load
 */
export function createFlagScene(log: unknown[]): CorpusScene {
  const probe = (key: number) => {
    log.push(key);
    return true;
  };
  const schema = {
    type: 'object',
    properties: {
      c: { type: 'string', controls: { visible: '@.probe(3)' } },
      a: { type: 'string', controls: { visible: '@.probe(1)' } },
      b: { type: 'string', controls: { visible: '@.probe(2)' } },
      o: {
        type: 'object',
        properties: { m: { type: 'string' } },
        controls: {
          fields: [{ targets: ['m'], controls: { visible: '@.probe(4)' } }],
        },
      },
      r: { type: 'string', controls: { resetInteraction: '@.probe(9)' } },
      u: { type: 'string' },
    },
  } as const;
  return {
    name: 'scene 5 flags and a reset predicate in authored order c, a, b',
    mount: () =>
      mountForm(
        schema,
        { c: 'c', a: 'a', b: 'b', o: { m: 'm' }, r: 'r', u: 'u' },
        { probe, version: 1 },
      ),
    steps: [
      writeAt('/u', 'unrelated'),
      [
        'context change',
        (root) => sourceEngine.setContext!(root, { probe, version: 2 }),
      ],
    ],
  };
}
