import type { SolvedBaseline } from '../../../../settle/types/solvedState';
import { readHandlerContext } from '../../../../settle/utils/readings/readHandlerContext';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** What design 4 scene a records for one corpus scene. */
export interface ContextObservation {
  /** Context members that differ from the keyed build, with the step, Solve and address. */
  readonly differences: string[];
  /** Live readings whose context was compared, so that an empty comparison is visible. */
  readonly readings: number;
  /** Context members of the sampled addresses after every Solve, as JSON text. */
  readonly samples: string[];
}

/** JSON text that keeps `undefined` visible. */
const show = (value: unknown): string =>
  value === undefined ? 'undefined' : JSON.stringify(value);

/** Handler-context members design 4 section 2.2 reads by key from one sealed view. */
const KEYED_MEMBERS = [
  'parentValue',
  'parentJSONSchema',
  'rootValue',
  'rootJSONSchema',
  'context',
] as const;

/**
 * Build the context members of one reading by key from a sealed view, as design 4 section 2.2
 * states: the view's root output and form context, the root's schema, and the parent's output
 * and schema read by key in the same view.
 * @param view - Sealed view the expected members are read from
 * @param parent - Parent lifetime of the reading, absent at the root
 * @returns The five members beyond the reading's own coordinates
 * @throws When the view has no root reading or lacks the named parent
 */
export function buildKeyedContext(
  view: SolvedBaseline,
  parent: number | undefined,
): Record<(typeof KEYED_MEMBERS)[number], unknown> {
  let root;
  for (const reading of view.fields.values())
    if (reading.path.length === 0) {
      root = reading;
      break;
    }
  if (!root) throw new Error('The view has no root reading');
  const parentReading =
    parent === undefined ? undefined : view.fields.get(parent);
  if (parent !== undefined && !parentReading)
    throw new Error(`The view lacks the parent ${parent}`);
  return {
    parentValue: parentReading ? parentReading.output : null,
    parentJSONSchema: parentReading ? parentReading.context.jsonSchema : null,
    rootValue: view.output,
    rootJSONSchema: root.context.jsonSchema,
    context: view.context,
  };
}

/**
 * Scene a's probe: after every Solve, each live reading's handler context, as `readHandlerContext`
 * gives it for that view, must hold the values a keyed read of the same view gives, compared by
 * `Object.is`. The expected side, `buildKeyedContext`, does not use `readHandlerContext`.
 * @param scene - Corpus scene to run
 * @param sampled - Pointers whose parentValue and parentJSONSchema are recorded after every Solve
 * @returns Every differing member, the number of readings compared and the samples
 */
export async function observeContext(
  scene: CorpusScene,
  sampled: readonly string[] = [],
): Promise<ContextObservation> {
  const observation = {
    differences: [] as string[],
    readings: 0,
    samples: [] as string[],
  };
  let step = '';
  let solveInStep = 0;
  engineProbe.onSolve = ({ result }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved') return;
    const { view } = result;
    for (const reading of view.fields.values()) {
      observation.readings++;
      const pointer = readPointer(reading) || '/';
      const context = readHandlerContext(view, reading.instance);
      if (sampled.includes(pointer))
        observation.samples.push(
          `${at} ${pointer} parentValue ${show(context.parentValue)} parentJSONSchema ${context.parentJSONSchema === null ? 'null' : 'present'}`,
        );
      const expected = buildKeyedContext(view, reading.parent);
      for (const member of KEYED_MEMBERS)
        if (!Object.is(context[member], expected[member]))
          observation.differences.push(`${at} ${pointer} context.${member}`);
    }
  };
  try {
    await runScene(scene, (next) => {
      step = next;
      solveInStep = 0;
    });
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
