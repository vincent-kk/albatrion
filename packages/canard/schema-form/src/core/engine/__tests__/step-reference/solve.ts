import { atOrBelow } from './atOrBelow';
import { CHARGE_BUDGET } from './chargeBudget';
import { components } from './components';
import { decisionFactsAgree } from './decisionFactsAgree';
import { type Equation, equations } from './equations';
import type { initialSources } from './initialSources';
import { keptSource } from './keptSource';
import { project } from './project';
import type {
  ClosingInputs,
  Computed,
  Contribution,
  Effects,
  Projection,
} from './project';
import { readAddress } from './readAddress';
import { readFormOutput } from './readFormOutput';
import { readProjection } from './readProjection';
import { readStoredCondition } from './readStoredCondition';
import { same } from './same';
import {
  CYCLIC_WRITE_INPUT,
  copyWriteInput,
} from './settleInput/copyWriteInput';
import type { CompletedLoop } from './solve/CompletedLoop';
import { consumedFacts } from './solve/consumedFacts';
import {
  type TupleEvaluations,
  evaluateTupleElement,
} from './solve/evaluateTupleElement';
import { isConstantAdmission } from './solve/isConstantAdmission';
import { occurrenceIdentity } from './solve/occurrenceIdentity';
import { publishFlags } from './solve/publishFlags';
import { sameConsumedFact } from './solve/sameConsumedFact';
import { solveFacts } from './solveFacts';
import type { FlagCall, TraceListener } from './traceTypes';
import type {
  DeclarationFailure,
  Field,
  FlagControl,
  FlagEntry,
  FormContext,
  Key,
  Reading,
  Result,
  Value,
} from './types';

/** Operation context held constant during a single Solve. */
export interface SolveContext {
  /** Default marks that release a protected load formula without installing data. */
  readonly refusedDefaults?: ReadonlySet<number>;
  /** Previous solved readings indexed by lifetime. */
  previous: Map<number, Reading>;
  /** Report a thrown declaration, with the target lifetime for a gate clause. */
  recordFailure?: (
    failure: DeclarationFailure,
    targetInstance?: number,
  ) => void;
  /** Clear a previous report for the same declaration occurrence. */
  clearFailure?: (
    instance: number,
    schemaPath: string,
    targetInstance?: number,
  ) => void;
  /** Keys from the previous successful Solve. */
  keys: ReadonlyMap<number, Key>;
  /** Effective whole ancestor writes relevant to this Solve. */
  whole: ReadonlySet<string>;
  /** Source provenance for working strategy transitions. */
  closing?: ClosingInputs;
  /** Form context for the reserved expression input. */
  context: FormContext;
  /** Suppressed formulas advance dependency keys using the held values. */
  automatic?: 'on' | 'off';
  /** Raw loaded and defaulted entries protected for the duration of the load. */
  loadInitial?: Pick<
    ReturnType<typeof initialSources>,
    'covers' | 'hasValue' | 'read' | 'forReadings' | 'clearDefaults'
  >;
  /** Seeded ordering of compatible declarations. */
  shuffle: <T>(elements: readonly T[]) => T[];
  /** Whether a direct gate without a contribution starts live. */
  undecidedDirectStartsLive?: boolean;
  /** Frozen commit and empty members for the departure admission Solve. */
  departureObservation?: {
    output: Value;
    emptySlots: ReadonlySet<number>;
    emptyMembers: readonly string[];
  };
  /**
   * Install branch sources a loop needs before reading and charging its next tuple.
   * @param fields - Current layout to expand.
   * @param projection - Working selections before any member of this sweep.
   * @param reads - Addresses read by the component.
   * @returns Whether the changed layout requires rebuilding the graph.
   */
  openLoopInputs?: (
    fields: readonly Field[],
    projection: Projection,
    reads: readonly string[],
  ) => boolean;
  /** Optional observation of the actual Solve graph and effects. */
  trace?: TraceListener;
  /** Successful flag results of this operation and the last published Solve, reused when their facts agree. */
  flagRegister?: Map<string, FlagEntry>;
}

/** Last distinct input tuple and spent evaluations of a loop member in this Solve. */
type LoopBudget = Map<string, { inputs: Value[]; count: number }>;

/** Working registers retained only while one Solve discovers its final layout. */
export interface SolveRegisters {
  /** Loop evaluations across visited layouts. */
  loopBudget: LoopBudget;
  /** Virtual tuple evaluations across visited layouts. */
  tupleEvaluations: TupleEvaluations;
  /** Completed sweeps in the preceding layout of this Solve. */
  completedLoops?: CompletedLoop[];
}

/** Provisional results and the final fixed-point observation. */
export interface Solved {
  /** Gate and derived registers over the same form. */
  effects: Effects;
  /** Reading and selection projection at the stopping point. */
  projection: Projection;
  /** Bound declaration equations in authored order. */
  rules: ReturnType<typeof equations>;
  /** Direct Solve predecessors indexed by equation ordinal. */
  edges: ReturnType<typeof components>['edges'];
  /** Whether a loop input opened a branch that needs another layout pass. */
  needsLayout?: true;
  /** Members of the exhausted Solve loop, when applicable. */
  error?: Result['error'];
  /** Successful flag results evaluated or reused in this layout, keyed like the register. */
  flagEntries?: Map<string, FlagEntry>;
}

/**
 * Compute only state-type effects to a compatible-order fixed point.
 * @param fields - Source tree addressed in its current layout.
 * @param context - Fixed memory and write facts for this Solve.
 * @param registers - Working evaluations across layouts visited by this Solve.
 * @returns Settled projection, or the last complete sweeps of the exhausted components.
 */
export function solve(
  fields: Field[],
  context: SolveContext,
  registers: SolveRegisters,
): Solved {
  const { loopBudget: budget, tupleEvaluations, completedLoops } = registers;
  const completed: CompletedLoop[] = [];
  registers.completedLoops = completed;
  // decisions.md: “The length of an array is the array's”. A departure
  // admission reads committed inputs; formulas and flags cannot add new data.
  const equationsAtLayout = equations(fields);
  const rules = context.departureObservation
    ? equationsAtLayout.filter(({ kind }) => kind === 'gate')
    : equationsAtLayout;
  const flagResults = new Map<number, Map<FlagControl, boolean>>();
  const flagEntries = new Map<string, FlagEntry>();
  const flagCalls: FlagCall[] = [];
  const effects: Effects = {
    gates: new Map(),
    computed: new Map(),
    undecidedDirectStartsLive: context.undecidedDirectStartsLive,
  };
  if (
    rules.length > 0 &&
    rules.every(isConstantAdmission) &&
    fields.every(
      ({ children, slot, template }) =>
        children.length === 0 ||
        (!template.isTerminal &&
          !slot.isOpaque &&
          slot.lastStrategy !== 'terminal' &&
          template.staticNodeTypes?.length === 1 &&
          (template.staticNodeTypes[0] === 'object' ||
            template.staticNodeTypes[0] === 'array')),
    )
  ) {
    for (const ordinal of context.shuffle(rules.map((_, index) => index)))
      effects.gates.set(ordinal, evaluateGate(rules[ordinal], []));
    const result = finish({
      effects,
      projection: project(fields, effects, context.closing),
      rules,
      edges: rules.map(() => []),
    });
    context.trace?.(solveFacts(rules, [], [], result));
    return result;
  }
  let projection = project(fields, effects, context.closing);

  const { graph, edges, hasTrailingScopes } = components(
    rules,
    fields,
    context.automatic === 'off' ? undefined : context.loadInitial?.covers,
    context.automatic === 'off' ? undefined : context.loadInitial?.hasValue,
  );
  const remaining = new Set(graph.keys());
  const hasLoops = graph.some(({ isLoop }) => isLoop);
  const identities = hasLoops ? rules.map(occurrenceIdentity) : [];
  const topologies = graph.map(({ isLoop, members }) =>
    isLoop
      ? members.map((index) => [
          identities[index],
          edges[index].map((predecessor) => identities[predecessor]),
        ])
      : [],
  );
  for (const loop of completedLoops ?? [])
    if (
      topologies.some((topology) => sameConsumedFact(loop.topology, topology))
    )
      completed.push(loop);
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
    if (
      context.openLoopInputs?.(
        fields,
        projection,
        component.members.flatMap((index) => rules[index].reads),
      )
    )
      return finish({ effects, projection, rules, edges, needsLayout: true });
    const topology = topologies[next];
    const inputs = component.members.map((index) =>
      consumedFacts(
        rules[index],
        fields,
        projection,
        context,
        read,
        hasTrailingScopes,
      ),
    );
    const preceding = completed.findIndex((loop) =>
      sameConsumedFact(loop.topology, topology),
    );
    const previous = completed[preceding];
    if (previous && sameConsumedFact(previous.inputs, inputs)) {
      for (const [position, ordinal] of component.members.entries()) {
        const { gates, computed } = previous.registers[position];
        if (gates) effects.gates.set(ordinal, gates);
        if (computed) effects.computed.set(ordinal, computed);
      }
      projection = project(fields, effects, context.closing);
      continue;
    }
    if (preceding >= 0) completed.splice(preceding, 1);
    if (context.trace) swept.push(...component.members);
    if (!sweep(component.members)) {
      blocked.add(next);
      failed.push(...component.members);
    } else {
      completed.push({
        topology,
        inputs,
        registers: component.members.map((index) => ({
          gates: effects.gates.get(index),
          computed: effects.computed.get(index),
        })),
      });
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
    const result = finish({
      effects,
      projection,
      rules,
      edges,
      error: { kind: 'solve', members },
    });
    context.trace?.(solveFacts(rules, graph, swept, result));
    return result;
  }
  const result = finish({ effects, projection, rules, edges });
  context.trace?.(solveFacts(rules, graph, swept, result));
  return result;

  /**
   * Publish the flags of the final projection, report the flag calls and attach the reusable results.
   * @param solved - Result of this layout.
   * @returns The same result with its flag entries.
   */
  function finish(solved: Solved): Solved {
    publishFlags(solved.projection, fields, flagResults);
    if (context.trace && rules.some(({ kind }) => kind === 'flag'))
      context.trace({ kind: 'flags', calls: flagCalls });
    return flagEntries.size > 0 ? { ...solved, flagEntries } : solved;
  }

  /**
   * Evaluate a flag equation where a field that selects it is live, or reuse its successful result.
   * @param rule - Flag equation at its host.
   * @returns Always false: a flag changes no register another declaration reads.
   */
  function evaluateFlag(rule: Extract<Equation, { kind: 'flag' }>): false {
    const selecting = rule.targets.filter(
      ({ field, control }) =>
        projection.bySlot.get(field.slot.id)?.isLive === true &&
        projection.selected.get(field.slot.id)?.flags?.includes(control),
    );
    if (selecting.length === 0) return false;
    const { field: host, schemaPath, expression } = rule;
    const inputs = rule.reads.map((path) => read(path, host));
    const facts = [host.path, rule.reads, inputs];
    const key = host.slot.instance + '\0' + schemaPath;
    let entry = context.flagRegister?.get(key);
    if (!entry || !decisionFactsAgree(entry.facts, facts)) {
      try {
        entry = { facts, value: Boolean(expression.run(inputs)) };
        flagCalls.push({
          path: host.path,
          instance: host.slot.instance,
          schemaPath,
          inputs,
          value: entry.value,
        });
        context.clearFailure?.(host.slot.instance, schemaPath);
        context.flagRegister?.set(key, entry);
      } catch (cause) {
        flagCalls.push({
          path: host.path,
          instance: host.slot.instance,
          schemaPath,
          inputs,
        });
        context.flagRegister?.delete(key);
        context.recordFailure?.({
          kind: 'flag',
          path: host.path,
          instance: host.slot.instance,
          declaration: rule.order,
          schemaPath,
          cause,
        });
        return false;
      }
    }
    flagEntries.set(key, entry);
    for (const { field, control } of rule.targets) {
      let byControl = flagResults.get(field.slot.id);
      if (!byControl) flagResults.set(field.slot.id, (byControl = new Map()));
      byControl.set(control, entry.value);
    }
    return false;
  }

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
      changed = false;
      for (const index of members) {
        const evaluation = evaluate(index, true);
        if (evaluation === 'exhausted') {
          effects.gates = gates;
          effects.computed = computed;
          projection = project(fields, effects, context.closing);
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
    if (rule.kind === 'flag') return evaluateFlag(rule);
    const { field } = rule;
    const target = rule.kind === 'gate' ? rule.branches[0][0]?.field : field;
    for (let owner = target?.parent; owner; owner = owner.parent) {
      const id = owner.slot.id;
      const reading =
        projection.bySlot.get(id) ?? projection.closingChildren.get(id);
      if (
        reading?.strategy === 'terminal' &&
        !projection.closingOutputs.has(id)
      )
        return false;
    }
    const instance = field.slot.id;
    const inputs = rule.reads.map((path, index) => {
      const rawField =
        rule.kind === 'gate' ? rule.rawConditionInputs.get(index) : undefined;
      if (
        rawField &&
        context.departureObservation?.emptySlots.has(rawField.slot.id)
      )
        return undefined;
      return rawField
        ? rule.kind === 'gate' && rule.storedConditionInputs?.includes(index)
          ? readStoredCondition(rawField, projection)
          : projection.raw.get(rawField.slot.id)
        : read(path, target);
    });
    if (rule.kind === 'gate') {
      if (isLoop && exceeded(index, inputs)) return 'exhausted';
      const next = evaluateGate(rule, inputs);
      if (same(next, effects.gates.get(index))) return false;
      effects.gates.set(index, next);
    } else {
      const reading =
        projection.bySlot.get(instance) ??
        projection.closingChildren.get(instance);
      const isLive = reading?.isLive === true;
      const selected = projection.selected.get(instance)?.derived?.order;
      const isSelected = isLive && selected === rule.order;
      const held =
        projection.terminalSources.has(instance) &&
        !projection.closingOutputs.has(instance)
          ? projection.base.get(instance)
          : keptSource(field.slot, true);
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
      const initial = context.loadInitial?.forReadings(projection.readings);
      const load = initial?.covers(field.path) ? initial : undefined;
      const ownsInitial = load?.owns(field.path);
      const givesDefault =
        context.automatic !== 'off' &&
        load &&
        !ownsInitial &&
        !context.refusedDefaults?.has(instance) &&
        projection.selected.get(instance)?.defaultValue !== undefined;
      let formula: Value;
      let didThrow = false;
      if (context.automatic !== 'off' && !givesDefault && isStale) {
        const { element, expression } = rule.derived;
        const { host } = rule;
        const schemaPath = expression.schemaPath ?? host.template.schemaPath;
        try {
          formula = element
            ? evaluateTupleElement(
                tupleEvaluations,
                rule.host,
                expression,
                element,
                inputs,
              )
            : expression.run(inputs);
          context.clearFailure?.(host.slot.instance, schemaPath);
        } catch (cause) {
          didThrow = true;
          context.recordFailure?.({
            kind: 'derived',
            path: host.path,
            instance: host.slot.instance,
            declaration: element ? host.template.order : rule.order,
            schemaPath,
            cause,
          });
        }
      }
      const copied = ownsInitial
        ? undefined
        : copyWriteInput(formula, field.template);
      const computed = copied === CYCLIC_WRITE_INPUT ? undefined : copied;
      const value =
        computed !== undefined && load
          ? load.combine(field.path, computed)
          : computed;
      const next: Computed = {
        key,
        value: givesDefault
          ? load.read(field.path)
          : value === undefined
            ? held
            : value,
        isFormula: value !== undefined,
        ...(didThrow ? { didThrow } : {}),
      };
      if (same(next, effects.computed.get(index)?.result)) return false;
      effects.computed.set(index, { instance, result: next });
    }
    projection = project(fields, effects, context.closing);
    return true;
  }

  /**
   * Evaluate a gate and its target admissions against the current projection.
   * @param rule - Concrete gate occurrence.
   * @param inputs - Projected or explicitly raw selector inputs.
   * @returns Contributions selected by the current evaluation.
   */
  function evaluateGate(
    rule: Extract<(typeof rules)[number], { kind: 'gate' }>,
    inputs: Value[],
  ): Contribution[] {
    const { field, order, condition } = rule;
    const target = rule.branches[0][0]?.field ?? field;
    let branch: 0 | 1;
    try {
      branch = condition.run(
        inputs.slice(0, condition.paths.length),
        (run, schemaPath, hostClimb, firstInput, pastLastInput) => {
          let host = target;
          for (let step = 0; step < hostClimb && host.parent; step++)
            host = host.parent;
          let rawTarget: number | undefined;
          for (let input = firstInput; input < pastLastInput; input++) {
            const field = rule.rawConditionInputs.get(input);
            if (field) {
              rawTarget = field.slot.instance;
              break;
            }
          }
          try {
            const value = run();
            context.clearFailure?.(host.slot.instance, schemaPath, rawTarget);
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
              rawTarget,
            );
            throw cause;
          }
        },
      )
        ? 0
        : 1;
    } catch {
      return field.template.active?.order === order
        ? [{ instance: field.slot.id, order, facets: {}, isLive: false }]
        : [];
    }
    return rule.branches[branch].map((patch) => {
      const { active, field: target } = patch;
      let isLive =
        patch.isLive ??
        (patch.admitsField !== false && !target.template.isBase
          ? true
          : undefined);
      if (active) {
        const schemaPath = active.schemaPath ?? target.template.schemaPath;
        try {
          isLive = Boolean(
            active.run(
              active.paths.map((path) =>
                read(readAddress(target.path, path), target),
              ),
            ),
          );
          context.clearFailure?.(target.slot.instance, schemaPath);
        } catch (cause) {
          isLive = false;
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
      return {
        instance: target.slot.id,
        order,
        facets: patch.facets,
        isLive,
        ...(isLive
          ? {
              admission: {
                declaration: order,
                schemaPath:
                  active?.schemaPath ??
                  condition.schemaPath ??
                  target.template.schemaPath,
              },
            }
          : {}),
      };
    });
  }

  /**
   * Read a solved output or its operation context.
   * @param path - Canonical pointer or reserved context token.
   * @param target - Rule target determining whether a private branch is visible.
   * @returns The input to the current declaration.
   */
  function read(path: string, target: Field | undefined): Value {
    if (path === '@') return context.context;
    // decisions.md: “The length of an array is the array's”. The replaced
    // portions are absent while reading the new member's departure controls.
    if (context.departureObservation) {
      const { output, emptyMembers } = context.departureObservation;
      return emptyMembers.some((member) => atOrBelow(member, path))
        ? undefined
        : readFormOutput(output, path);
    }
    for (let owner = target?.parent; owner; owner = owner.parent)
      if (
        atOrBelow(owner.path, path) &&
        projection.closingOutputs.has(owner.slot.id)
      )
        return readFormOutput(
          projection.closingOutputs.get(owner.slot.id),
          path.slice(owner.path.length),
        );
    return readProjection(projection, path);
  }

  /**
   * Charge the first tuple in this Solve and each change from the latest charged tuple.
   * @param index - Identity in the running loop.
   * @param inputs - Complete state read by this member.
   * @returns Whether this is its 65th charged evaluation.
   */
  function exceeded(index: number, inputs: Value[]): boolean {
    const key = loopChargeKey(index);
    const previous = budget.get(key);
    if (previous && same(previous.inputs, inputs)) return false;
    const count = (previous?.count ?? 0) + 1;
    budget.set(key, { inputs, count });
    return count > CHARGE_BUDGET;
  }

  /**
   * Identify the charge coordinate of a bound declaration.
   * @param index - Ordinal of the current declaration occurrence.
   * @returns Slot and authored declaration for this Solve.
   */
  function loopChargeKey(index: number): string {
    const rule = rules[index];
    const target =
      rule.kind === 'gate'
        ? (rule.branches[0][0]?.field ?? rule.field)
        : rule.field;
    return target.slot.id + ':' + rule.order;
  }
}
