import { atOrBelow } from './atOrBelow';
import { components } from './components';
import { declarations } from './declarations';
import type { initialSources } from './initialSources';
import { keptSource } from './keptSource';
import { project } from './project';
import type { Contribution, Effects, Projection } from './project';
import { readAddress } from './readAddress';
import { readProjection } from './readProjection';
import { same } from './same';
import { solveFacts } from './solveFacts';
import type { TraceListener } from './traceTypes';
import type {
  DeclarationFailure,
  Field,
  FormContext,
  GateDecision,
  Key,
  Reading,
  Result,
  Value,
} from './types';
import { withVirtualDependencies } from './withVirtualDependencies';

/** Operation context held constant during a single Solve. */
export interface SolveContext {
  /** Previous solved readings indexed by lifetime. */
  previous: Map<number, Reading>;
  /** Previous solved gate decisions, consulted only when evaluation throws. */
  previousGates?: ReadonlyMap<string, GateDecision>;
  /** Report a thrown declaration, with the target lifetime for a gate clause. */
  recordFailure?: (
    failure: DeclarationFailure,
    targetInstance?: number,
  ) => void;
  /** Clear a previous report for the same declaration occurrence. */
  recordSuccess?: (
    instance: number,
    schemaPath: string,
    targetInstance?: number,
  ) => void;
  /** Keys from the previous successful Solve. */
  keys: ReadonlyMap<number, Key>;
  /** Effective whole ancestor writes relevant to this Solve. */
  whole: ReadonlySet<string>;
  /** Form context for the reserved expression input. */
  context: FormContext;
  /** Suppressed formulas advance dependency keys using the held values. */
  automatic?: 'on' | 'off';
  /** Raw loaded and defaulted entries protected for the duration of the load. */
  loadInitial?: Pick<
    ReturnType<typeof initialSources>,
    'read' | 'owns' | 'combine' | 'covers'
  >;
  /** Seeded ordering of compatible declarations. */
  shuffle: <T>(elements: readonly T[]) => T[];
  /** Whether a direct gate without a contribution starts live. */
  undecidedDirectStartsLive?: boolean;
  /** Optional observation of the actual Solve graph and effects. */
  trace?: TraceListener;
}

/** Provisional results and the final fixed-point observation. */
export interface Solved {
  /** Gate and derived registers over the same form. */
  effects: Effects;
  /** Reading and selection projection at the stopping point. */
  projection: Projection;
  /** Last decisions of gate occurrences that contributed to this Solve. */
  gateDecisions: Map<string, GateDecision>;
  /** Members of the exhausted Solve loop, when applicable. */
  error?: Result['error'];
}

/**
 * Compute only state-type effects to a compatible-order fixed point.
 * @param fields - Source tree addressed in its current layout.
 * @param context - Fixed memory and write facts for this Solve.
 * @returns Settled projection, or the last complete sweeps of the exhausted components.
 */
export function solve(fields: Field[], context: SolveContext): Solved {
  const rules = declarations(fields);
  const effects: Effects = {
    gates: new Map(),
    computed: new Map(),
    undecidedDirectStartsLive: context.undecidedDirectStartsLive,
  };
  const previousInputs = new Map<number, Value>();
  const counts = new Map<number, number>();
  let projection = project(fields, effects);
  let gateDecisions = new Map<string, GateDecision>();

  const dependencies = withVirtualDependencies(rules, fields);
  const graph = components(
    dependencies,
    fields,
    context.automatic === 'off' ? undefined : context.loadInitial?.covers,
  );
  const remaining = new Set(graph.keys());
  const blocked = new Set<number>();
  const failed: number[] = [];
  const swept: number[] = [];
  while (remaining.size > 0) {
    const [next] = context.shuffle(
      [...remaining].filter((index) =>
        graph[index].predecessors.every(
          (predecessor) => !remaining.has(predecessor),
        ),
      ),
    );
    const component = graph[next];
    remaining.delete(next);
    if (
      component.predecessors.some((predecessor) => blocked.has(predecessor))
    ) {
      blocked.add(next);
      continue;
    }
    if (!component.isLoop) {
      for (const ordinal of context.shuffle(component.members))
        evaluate(ordinal, false);
      continue;
    }
    if (context.trace) swept.push(...component.members);
    if (!sweep(component.members)) {
      blocked.add(next);
      failed.push(...component.members);
    }
  }
  if (failed.length > 0) {
    const members = failed
      .sort((left, right) => left - right)
      .map((index) => ({
        path: rules[index].field.path,
        instance: rules[index].field.slot.instance,
        declaration: rules[index].order,
      }));
    const result: Solved = {
      effects,
      projection,
      gateDecisions,
      error: { kind: 'solve', members },
    };
    context.trace?.(solveFacts(dependencies, graph, swept, result));
    return result;
  }
  const result = { effects, projection, gateDecisions };
  context.trace?.(solveFacts(dependencies, graph, swept, result));
  return result;

  /**
   * Sweep one authored loop, rolling back any partially completed sweep at failure.
   * @param members - Declaration ordinals in document and array order.
   * @returns Whether the component reached a stable sweep.
   */
  function sweep(members: number[]): boolean {
    let changed = true;
    while (changed) {
      const gates = new Map(effects.gates);
      const computed = new Map(effects.computed);
      const decisions = new Map(gateDecisions);
      changed = false;
      for (const index of members) {
        const evaluation = evaluate(index, true);
        if (evaluation === 'exhausted') {
          effects.gates = gates;
          effects.computed = computed;
          gateDecisions = decisions;
          projection = project(fields, effects);
          return false;
        }
        changed = changed || evaluation;
      }
    }
    return true;
  }

  /**
   * Settle one declaration with the current complete projection as input.
   * @param index - Runtime declaration identity.
   * @param isLoop - Whether changed inputs use the per-member budget.
   * @returns Whether its register changed or its loop exhausted the budget.
   */
  function evaluate(index: number, isLoop: boolean): boolean | 'exhausted' {
    const rule = rules[index];
    const { field } = rule;
    const instance = field.slot.id;
    const inputs = rule.reads.map((path, index) => {
      const rawField =
        rule.kind === 'gate' ? rule.rawConditionInputs.get(index) : undefined;
      return rawField ? projection.raw.get(rawField.slot.id) : read(path);
    });
    if (rule.kind === 'gate') {
      if (isLoop && exceeded(index, inputs)) return 'exhausted';
      const next = evaluateGate(rule, inputs);
      if (same(next, effects.gates.get(index))) return false;
      effects.gates.set(index, next);
    } else {
      const isLive = projection.readings.get(field.path)?.isLive === true;
      const selected = projection.selected.get(instance)?.derived?.order;
      const isSelected = isLive && selected === rule.order;
      const held = keptSource(field.slot, true);
      if (isLoop && exceeded(index, [isSelected, held, inputs]))
        return 'exhausted';
      if (!isSelected) return false;
      const key = { declaration: rule.order, inputs };
      const isNew = !context.previous.get(field.slot.instance)?.isLive;
      const isStale =
        isNew ||
        !same(context.keys.get(instance), key) ||
        [...context.whole].some(
          (path) => path !== field.path && atOrBelow(path, field.path),
        );
      const load = context.loadInitial?.covers(field.path)
        ? context.loadInitial
        : undefined;
      const ownsInitial = load?.owns(field.path);
      const givesDefault =
        context.automatic !== 'off' &&
        load &&
        !ownsInitial &&
        projection.selected.get(instance)?.defaultValue !== undefined;
      let formula: Value;
      if (context.automatic !== 'off' && !givesDefault && isStale) {
        const { expression } = rule.derived;
        const schemaPath = expression.schemaPath ?? field.template.schemaPath;
        try {
          formula = expression.run(inputs);
          context.recordSuccess?.(field.slot.instance, schemaPath);
        } catch (cause) {
          context.recordFailure?.({
            kind: 'derived',
            path: field.path,
            instance: field.slot.instance,
            declaration: rule.order,
            schemaPath,
            cause,
          });
        }
      }
      const computed = ownsInitial ? undefined : formula;
      const value =
        computed !== undefined && load
          ? load.combine(field.path, computed)
          : computed;
      const next = {
        key,
        value: givesDefault
          ? load.read(field.path)
          : value === undefined
            ? held
            : value,
        isFormula: value !== undefined,
      };
      if (same(next, effects.computed.get(index)?.result)) return false;
      effects.computed.set(index, { instance, result: next });
    }
    projection = project(fields, effects);
    return true;
  }

  /**
   * Evaluate a gate and its target admissions against the current projection.
   * @param rule - Concrete gate occurrence.
   * @param inputs - Projected or explicitly raw selector inputs.
   * @returns Contributions for the new or retained decision.
   */
  function evaluateGate(
    rule: Extract<(typeof rules)[number], { kind: 'gate' }>,
    inputs: Value[],
  ): Contribution[] {
    const { field, order, condition } = rule;
    const target = rule.branches[0][0]?.field ?? field;
    const key = target.slot.id + ':' + order;
    const previous = gateDecisions.get(key) ?? context.previousGates?.get(key);
    let branch: 0 | 1;
    let isRetained = false;
    try {
      branch = condition.run(
        inputs.slice(0, condition.paths.length),
        (run, schemaPath, hostClimb) => {
          let host = target;
          for (let step = 0; step < hostClimb && host.parent; step++)
            host = host.parent;
          try {
            const value = run();
            context.recordSuccess?.(
              host.slot.instance,
              schemaPath,
              target.slot.instance,
            );
            return value;
          } catch (cause) {
            context.recordFailure?.(
              {
                kind: 'gate',
                path: host.path,
                instance: host.slot.instance,
                declaration: order,
                schemaPath,
                cause,
              },
              target.slot.instance,
            );
            throw cause;
          }
        },
      )
        ? 0
        : 1;
    } catch {
      if (!previous)
        return field.template.active?.order === order
          ? [{ instance: field.slot.id, facets: {}, isLive: false }]
          : [];
      branch = previous.branch;
      isRetained = true;
    }
    const admissions = new Map(previous?.admissions);
    const contributions = rule.branches[branch].map((patch) => {
      const { active, field: target } = patch;
      let isLive =
        patch.isLive ??
        (patch.admitsField !== false && !target.template.isBase
          ? true
          : undefined);
      if (active) {
        const schemaPath = active.schemaPath ?? target.template.schemaPath;
        isLive = admissions.get(schemaPath) ?? false;
        if (!isRetained)
          try {
            isLive = Boolean(
              active.run(
                active.paths.map((path) =>
                  read(readAddress(target.path, path)),
                ),
              ),
            );
            admissions.set(schemaPath, isLive);
            context.recordSuccess?.(target.slot.instance, schemaPath);
          } catch (cause) {
            context.recordFailure?.({
              kind: 'gate',
              path: target.path,
              instance: target.slot.instance,
              declaration: order,
              schemaPath,
              cause,
            });
          }
      }
      return { instance: target.slot.id, facets: patch.facets, isLive };
    });
    gateDecisions.set(key, { branch, admissions });
    return contributions;
  }

  /**
   * Read a solved output or its operation context.
   * @param path - Canonical pointer or reserved context token.
   * @returns The input to the current declaration.
   */
  function read(path: string): Value {
    return path === '@' ? context.context : readProjection(projection, path);
  }

  /**
   * Charge the first evaluation and every change of a loop member's input tuple.
   * @param index - Identity in the running loop.
   * @param inputs - Complete state read by this member.
   * @returns Whether this is its 51st charged evaluation.
   */
  function exceeded(index: number, inputs: Value[]): boolean {
    if (same(previousInputs.get(index), inputs)) return false;
    previousInputs.set(index, inputs);
    const count = (counts.get(index) ?? 0) + 1;
    counts.set(index, count);
    return count > 50;
  }
}
