import {
  PointerOperator,
  readPointerSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import { readProjectionOutput } from '../../../../settle/solve/utils/projection/readProjectionOutput';
import type { SolveJournal, SolveResult } from '../../../../settle/types/solve';
import { readOutput } from '../../../../settle/utils/readings/readOutput';
import { runScene } from '../corpus/runScene';
import type { CorpusRoot } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import type { FlagReadingScene } from './createFlagReadingScenes';
import { type FlagCall, flagCallLog } from './flagCallLog';
import { layoutProbe } from './layoutProbe';

/** What one Solve of a flag reading scene showed. */
export interface FlagSolve {
  /** `<step> solve <ordinal>`. */
  readonly label: string;
  /** `solved` or `budget`. */
  readonly kind: SolveResult['kind'];
  /** Context probe calls made inside this Solve, in call order. */
  readonly calls: readonly FlagCall[];
  /** Flag `(host, schema path)` pairs the view evaluated, in evaluation order. */
  readonly keys: readonly string[];
  /** The Solve's journal, when it completed. */
  readonly journal?: SolveJournal;
  /** Flag reads where `readOutput` and `readProjectionOutput` disagree on the evaluator's root. */
  readonly readerDifferences: readonly string[];
  /** Flag reads compared by the two readers. */
  readonly readerCount: number;
  /** Evaluation outcomes in the order the result lists them. */
  readonly evaluations: readonly string[];
  /** Flags of every reading of the view (or the diagnostic), by pointer. */
  readonly flags: Readonly<Record<string, string>>;
  /** Lifetimes of every reading, by pointer. */
  readonly instances: Readonly<Record<string, number>>;
  /** Per layout of this Solve, the output at the scene's layout paths. */
  readonly layouts: readonly string[];
}

/** What a scene showed: its Solves, and after each step the mounted state. */
export interface FlagReadingObservation {
  readonly solves: readonly FlagSolve[];
  /** After each step: `<step> | <pointer> visible … readOnly … disabled …` and the diagnostics. */
  readonly steps: readonly string[];
  /** After each step: the root's committed value and output. */
  readonly values: readonly string[];
  /** The root's committed value after the last step. */
  readonly value: unknown;
}

/** JSON of a value, with `undefined` and errors spelled out. */
const show = (value: unknown) =>
  value === undefined
    ? 'undefined'
    : JSON.stringify(value, (_, member: unknown) =>
        member instanceof Error ? `Error: ${member.message}` : member,
      );

/** The mounted node state that delivery gives a field input. */
const readDelivered = (root: CorpusRoot, pointer: string) => {
  const node = pointer === '' ? root : root.find(pointer);
  if (!node) return `${pointer} not mounted`;
  const flag = (name: string) => String(Reflect.get(node, name));
  return `${pointer} active ${flag('isActive')} visible ${flag('isVisible')} readOnly ${flag('isReadOnly')} disabled ${flag('isDisabled')}`;
};

/** The root's settlement diagnostics: status, cause, commit and the budget when present. */
const readDiagnostics = (root: CorpusRoot) => {
  const diagnostics = Reflect.get(root, 'diagnostics') as Record<string, unknown>;
  const { status, cause, commit, exceededBudget } = diagnostics;
  return `diagnostics ${show({ status, cause, commit, exceededBudget })}`;
};

/**
 * Run a flag reading scene with the engine probe, the flag listener and the layout probe.
 * @param scene - Scene to run
 * @param watched - Pointers whose delivered flags are read after each step
 * @returns Each Solve's record and the state after each step
 */
export async function observeFlagReadings(
  scene: FlagReadingScene,
  watched: readonly string[] = ['/h'],
): Promise<FlagReadingObservation> {
  const solves: FlagSolve[] = [];
  const steps: string[] = [];
  const values: string[] = [];
  let step = '';
  let solveInStep = 0;
  let callStart = 0;
  let keys: string[] = [];
  let readerDifferences: string[] = [];
  let readerCount = 0;
  let layouts: string[] = [];
  engineProbe.onSolveStart = () => {
    callStart = flagCallLog.length;
    keys = [];
    readerDifferences = [];
    readerCount = 0;
    layouts = [];
  };
  engineProbe.onFlagEvaluate = ({ root, host, schemaPath, dependencies }) => {
    keys.push(`${host || '/'} ${schemaPath}`);
    for (const dependency of dependencies) {
      const path = resolvePointer(host, dependency);
      if (readPointerSegment(path, 0) === PointerOperator.Context) continue;
      readerCount++;
      const output = show(readOutput(root.output, path));
      const projection = show(readProjectionOutput(root, path));
      if (output !== projection)
        readerDifferences.push(`${path} readOutput ${output} readProjectionOutput ${projection}`);
    }
  };
  layoutProbe.onLayout = (root) => {
    const paths = scene.layoutPaths ?? [];
    layouts.push(paths.map((path) => `${path} ${show(readOutput(root.output, path))}`).join(', '));
  };
  engineProbe.onSolve = ({ result }) => {
    const readings = result.kind === 'solved' ? result.view.fields : result.diagnostic.fields;
    const pointers = new Map<number, string>();
    const flags: Record<string, string> = {};
    const instances: Record<string, number> = {};
    for (const [instance, reading] of readings) {
      const pointer = readPointer(reading) || '/';
      pointers.set(instance, pointer);
      flags[pointer] = show(reading.flags);
      instances[pointer] = instance;
    }
    solves.push({
      label: `${step} solve ${++solveInStep}`,
      kind: result.kind,
      calls: flagCallLog.slice(callStart),
      keys,
      journal: result.kind === 'solved' ? result.journal : undefined,
      readerDifferences,
      readerCount,
      evaluations: result.evaluations.map(
        ({ declaration, instance, error }) =>
          `${String(declaration)} at ${pointers.get(instance) ?? `#${instance}`}${error ? ` error ${error.message}` : ''}`,
      ),
      flags,
      instances,
      layouts,
    });
  };
  try {
    const root = await runScene(
      scene,
      (next) => {
        step = next;
        solveInStep = 0;
      },
      (root, at) => {
        steps.push(
          [at, ...watched.map((pointer) => readDelivered(root, pointer)), readDiagnostics(root)].join(' | '),
        );
        values.push(`${at} value ${show(root.value)} output ${show(Reflect.get(root, 'outputValue'))}`);
      },
    );
    return { solves, steps, values, value: root.value };
  } finally {
    disarmEngineProbe();
    layoutProbe.onLayout = undefined;
  }
}
