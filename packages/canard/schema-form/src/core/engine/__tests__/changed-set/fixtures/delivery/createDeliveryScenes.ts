import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/**
 * Run a step that is expected to throw, so a failing operation stays a scene step.
 * @param label - Step label
 * @param run - Step body
 * @returns A corpus step that records nothing when the body throws
 */
const tolerate = (
  label: string,
  run: (root: CorpusRoot) => void,
): readonly [string, (root: CorpusRoot) => void] => [
  label,
  (root) => {
    try {
      run(root);
    } catch {
      // The failure itself is the scene: its publication is what the probe observes.
    }
  },
];

/**
 * The scenes the reviewer adds to design 4 scene c, one per place where it says section 2.3 is
 * wrong: a nested reset scope, a publication with no live field, a failed operation that
 * suspends a record and a later one that recovers it, and misfit lamps inside a load scope.
 * @returns Scenes named for the phase each exercises
 */
export function createDeliveryScenes(): CorpusScene[] {
  const nested = {
    type: 'object',
    properties: {
      scope: {
        type: 'object',
        properties: {
          a: { type: 'object', properties: { a1: { type: 'string' } } },
          b: { type: 'object', properties: { b1: { type: 'string' } } },
        },
      },
    },
  } as const;
  const failing = {
    type: 'object',
    properties: {
      a: { type: 'string' },
      o: {
        type: 'object',
        controls: { active: '../go !== true' },
        properties: { y: { type: 'string' }, z: { type: 'string' } },
      },
      go: { type: 'boolean' },
      x: {
        type: 'number',
        controls: { derived: '../go === true ? ../y + 1 : 0' },
      },
      y: {
        type: 'number',
        controls: { derived: '../go === true ? ../x + 1 : 0' },
      },
      other: { type: 'string' },
    },
  } as const;
  const misfits = {
    type: 'object',
    properties: {
      scope: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          b: { type: 'object', properties: { b1: { type: 'number' } } },
          c: { type: 'number' },
        },
      },
    },
  } as const;
  return [
    {
      name: 'delivery nested reset scope',
      mount: () =>
        mountForm(nested, { scope: { a: { a1: 'x' }, b: { b1: 'y' } } }),
      steps: [
        writeAt('/scope/b/b1', 'z'),
        [
          '/scope resetSubtree()',
          (root) => requireAt(root, '/scope').resetSubtree?.(),
        ],
      ],
    },
    {
      // `go` makes the first Solve exceed its budget (x and y read each other), so the operation
      // publishes the diagnostic sweep, where `o` is inactive while the committed view keeps it.
      name: 'delivery failed operation suspends, then a write recovers',
      mount: () =>
        mountForm(failing, { a: 'a', o: { y: 'y', z: 'z' }, other: 'x' }),
      steps: [
        tolerate('/go <- true (budget)', (root) =>
          requireAt(root, '/go').setValue(true),
        ),
        writeAt('/go', false),
        writeAt('/other', 'w'),
      ],
    },
    {
      name: 'delivery misfit lamps inside a reset scope',
      mount: () =>
        mountForm(misfits, { scope: { a: 'x', b: { b1: 'y' }, c: 'z' } }),
      steps: [
        writeAt('/scope', { a: 1, b: { b1: 2 }, c: 3 }),
        [
          '/scope resetSubtree()',
          (root) => requireAt(root, '/scope').resetSubtree?.(),
        ],
      ],
    },
    {
      name: 'delivery root write of a non-object',
      mount: () =>
        mountForm(
          { type: 'object', properties: { a: { type: 'string' } } },
          { a: 'x' },
        ),
      steps: [writeAt('', 'text'), writeAt('', { a: 'y' })],
    },
  ];
}
