import type { ReplayReading } from '../types';
import type { CoverageField } from './CoverageField';
import type { CoverageInput } from './CoverageInput';
import type { CoverageRegister } from './CoverageRegister';
import type { SolveTrace } from './SolveTrace';

let traces: SolveTrace[] = [];
let versions = new WeakMap<object, number>();
let syntheticBindings: SolveTrace['syntheticBindings'] = [];
let explicitRepairs = new Map<
  string,
  { pointer: string; decision?: string; value?: unknown }
>();
let decisions = new Map<
  string,
  { before: boolean | undefined; after: boolean | undefined }
>();

/** Save geometry and source journals with separate version numbering in each engine. */
export const coverageCapture = {
  reset() {
    traces = [];
    versions = new WeakMap();
    syntheticBindings = [];
    explicitRepairs = new Map();
    decisions = new Map();
  },
  result() {
    return traces;
  },
  openSolve() {
    syntheticBindings = [];
    explicitRepairs = new Map();
    decisions = new Map();
  },
  syntheticBinding(path: readonly (string | number)[]) {
    syntheticBindings.push(path);
  },
  gateChange(
    key: string,
    before: boolean | undefined,
    after: boolean | undefined,
  ) {
    decisions.set(key, {
      before: decisions.has(key) ? decisions.get(key)?.before : before,
      after,
    });
  },
  effect(path: readonly (string | number)[]) {
    traces.at(-1)?.effects.push(path);
  },
  repair(
    targets: ReadonlySet<string>,
    decision: string | undefined,
    value: unknown,
  ) {
    for (const pointer of targets)
      explicitRepairs.set(JSON.stringify([pointer, decision]), {
        pointer,
        decision,
        value,
      });
  },
  start(
    prior: object | undefined,
    input: CoverageInput,
    equations: readonly {
      readonly kind: string;
      readonly rule?: { readonly key?: string };
      readonly targets?: readonly string[];
    }[],
  ) {
    const effects: (readonly (string | number)[])[] = [];
    for (const equation of equations) {
      const gate = equation.rule?.key && decisions.get(equation.rule.key);
      if (equation.kind === 'gate' && gate && gate.before !== gate.after)
        for (const target of equation.targets ?? [])
          effects.push(readPointer(target));
    }
    traces.push({
      before: prior && versions.get(prior),
      edits: new Set([
        ...(input.canonicalBindings?.installedEdits?.keys() ?? []),
        ...(input.canonicalBindings?.edits.keys() ?? []),
      ]),
      paths: [
        ...(!prior || !input.load
          ? input.provenance.map(({ path }) => path)
          : []),
        ...input.invalidatedAncestors,
      ],
      explicitRepairs: [...explicitRepairs.values()].map(
        ({ pointer, decision, value }) => ({
          path: readPointer(pointer),
          decision,
          value,
        }),
      ),
      effects,
      occurrences: [],
      spans: [],
      live: 0,
      published: new Set(),
      syntheticBindings,
    });
  },
  occurrence(field: CoverageField, parent: number | undefined) {
    const trace = traces.at(-1);
    if (!trace) throw new Error('Missing frozen Solve occurrence trace');
    const ordinal = trace.occurrences.length;
    trace.occurrences.push({
      source: field.source,
      slot: field.source.slot,
      path: field.source.path,
      template: field.template.id,
      parent,
      live: field.isLive,
      priorLiveStart: trace.live,
      storage: field.source.storage,
      raw: field.raw,
      held: field.held,
      entry: field.entry,
      effective: field.effective,
      required: field.isRequired,
      branch: field.hasChildLayout,
    });
    return ordinal;
  },
  allocate(ordinal: number, instance: number, allocates: boolean) {
    const field = traces.at(-1)?.occurrences[ordinal];
    if (!field) throw new Error('Missing frozen allocation occurrence');
    field.provisional = instance;
    field.allocates = allocates;
  },
  register(ordinal: number, computation: CoverageRegister | undefined) {
    const field = traces.at(-1)?.occurrences[ordinal];
    if (!field) throw new Error('Missing frozen formula occurrence');
    field.computation = computation;
  },
  publish(ordinal: number, instance: number) {
    const trace = traces.at(-1);
    if (!trace) throw new Error('No frozen coverage trace');
    trace.occurrences[ordinal].instance = instance;
    if (!trace.published.has(instance)) {
      trace.occurrences[ordinal].firstPublication = true;
      trace.live++;
    }
    trace.published.add(instance);
  },
  borrow(...span: SolveTrace['spans'][number]) {
    traces.at(-1)?.spans.push(span);
  },
  finish(
    fields: ReadonlyMap<number, ReplayReading>,
    completes: boolean,
    load: boolean,
    frozen: boolean,
  ) {
    const trace = traces.at(-1);
    if (!trace) throw new Error('No completed coverage trace');
    trace.completes = completes;
    trace.load = load;
    if (frozen) {
      const live = new Map(
        [...fields.keys()].map((instance, position) => [instance, position]),
      );
      trace.live = live.size;
      let rank = live.size;
      for (
        let position = trace.occurrences.length - 1;
        position >= 0;
        position--
      ) {
        const occurrence = trace.occurrences[position];
        if (occurrence.instance !== undefined && occurrence.firstPublication) {
          occurrence.livePosition = live.get(occurrence.instance);
          rank = occurrence.livePosition ?? rank;
        }
        occurrence.priorLiveStart = rank;
        if (occurrence.instance !== undefined)
          occurrence.reading = fields.get(occurrence.instance);
      }
    }
    versions.set(fields, traces.length - 1);
  },
};

/** @param pointer - Frozen engine data address. @returns Ordered pointer tokens. */
function readPointer(pointer: string): readonly string[] {
  return pointer === ''
    ? []
    : pointer
        .slice(1)
        .split('/')
        .map((key) => key.replace(/~1/g, '/').replace(/~0/g, '~'));
}
