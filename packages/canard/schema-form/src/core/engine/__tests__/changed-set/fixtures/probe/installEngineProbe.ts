// Installed by Vitest before a changed-set judge loads the engine; each vi.mock wraps a
// product module and returns its actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import type { ProjectedField } from '../../../../settle/solve/types/projectedField';
import { engineProbe } from './engineProbe';

vi.mock('../../../../settle/solve', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/solve')>();
  engineProbe.actualSolve = actual.solve;
  const solve: typeof actual.solve = (input) => {
    const computed = new Set<{ readonly pointer: string }>();
    const flagHosts: string[] = [];
    const registerTargets = new Set<string>();
    engineProbe.computed = computed;
    engineProbe.flagHosts = flagHosts;
    engineProbe.registerTargets = registerTargets;
    engineProbe.onSolveStart?.();
    try {
      const result = actual.solve(input);
      engineProbe.onSolve?.({
        input,
        result,
        computed: new Set([...computed].map(({ pointer }) => pointer)),
        flagHosts,
        registerTargets,
      });
      return result;
    } finally {
      engineProbe.computed = undefined;
      engineProbe.flagHosts = undefined;
      engineProbe.registerTargets = undefined;
    }
  };
  return { ...actual, solve };
});

// Every projected field the projector or a branch refresh binds is computed in this Solve.
vi.mock(
  '../../../../settle/solve/utils/projection/utils/bindProjectedSchema',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/utils/bindProjectedSchema')
      >();
    const bindProjectedSchema: typeof actual.bindProjectedSchema = (
      ...args
    ) => {
      const projected = actual.bindProjectedSchema(...args);
      engineProbe.computed?.add(projected);
      return projected;
    };
    return { ...actual, bindProjectedSchema };
  },
);

// Design 3 takes a container reopened from its checkpoint row as backed by the row: unless the
// probe counts it as computed, its own binding leaves the record and its children stay.
vi.mock(
  '../../../../settle/solve/utils/projection/candidate/children/readCheckpointContainer',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/children/readCheckpointContainer')
      >();
    const readCheckpointContainer: typeof actual.readCheckpointContainer = (
      ...args
    ) => {
      const projected: ProjectedField | undefined =
        actual.readCheckpointContainer(...args);
      if (projected && !engineProbe.isContainerRowComputed)
        engineProbe.computed?.delete(projected);
      return projected;
    };
    return { ...actual, readCheckpointContainer };
  },
);

// A register the layout judges changed re-enters its readers; its targets are what the journal
// must name. The record is kept here, apart from the journal, from the judgment's own answer.
vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/hasRegisterChanged',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/registers/hasRegisterChanged')
      >();
    const hasRegisterChanged: typeof actual.hasRegisterChanged = (
      state,
      member,
      prior,
    ) => {
      const changed = actual.hasRegisterChanged(state, member, prior);
      if (changed)
        for (const target of member.targets)
          engineProbe.registerTargets?.add(target);
      return changed;
    };
    return { ...actual, hasRegisterChanged };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/createFlagEvaluator',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/createFlagEvaluator')
      >();
    const createFlagEvaluator: typeof actual.createFlagEvaluator = (
      ...args
    ) => {
      const evaluator = actual.createFlagEvaluator(...args);
      const [root, , expressions] = args;
      const seen = new Set<string>();
      const hosts = engineProbe.flagHosts;
      return {
        readEvaluations: (instances) =>
          readAs('flagEvaluations', () => evaluator.readEvaluations(instances)),
        evaluate(schemaPath, host, declaration) {
          const key = JSON.stringify([host, schemaPath]);
          if (!seen.has(key)) {
            seen.add(key);
            hosts?.push(host);
            engineProbe.onFlagEvaluate?.({
              root,
              host,
              schemaPath,
              dependencies: expressions.get(schemaPath)?.dependencies ?? [],
            });
          }
          return evaluator.evaluate(schemaPath, host, declaration);
        },
      };
    };
    return { ...actual, createFlagEvaluator };
  },
);

vi.mock('../../../../settle/operation', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/operation')>();
  const operation: typeof actual.operation = (state, input, ...rest) => {
    engineProbe.onOperationStart?.(input);
    const outcome = actual.operation(state, input, ...rest);
    engineProbe.onOperation?.(state, input);
    return outcome;
  };
  return { ...actual, operation };
});

vi.mock(
  '../../../../settle/publish/utils/delivery/queuePublishedChanges',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/delivery/queuePublishedChanges')
      >();
    const queuePublishedChanges: typeof actual.queuePublishedChanges = (
      context,
      emittingInputs,
    ) => {
      engineProbe.onDelivery?.(
        [...context.changedNodes].map((node) =>
          String(Reflect.get(node, 'path')),
        ),
        context.changedNodes,
      );
      return actual.queuePublishedChanges(context, emittingInputs);
    };
    return { ...actual, queuePublishedChanges };
  },
);

// Path read counts: each `get` of the path lookup is reported with the reader that asked, the
// occurrences it descended through and the child route maps built for it. A route map is seen as
// the `readFormattedPointerSegment` calls beyond the one that reads the requested token.
vi.mock(
  '../../../../settle/solve/utils/view/createInstancesByPath',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/createInstancesByPath')
      >();
    const createInstancesByPath: typeof actual.createInstancesByPath = (
      ...args
    ) => {
      const lookup = actual.createInstancesByPath(...args);
      return {
        get(pointer) {
          const listener = engineProbe.onPathRead;
          if (!listener) return lookup.get(pointer);
          const counts = { steps: 0, routeBuilds: 0, routeEntries: 0 };
          engineProbe.pathRead = counts;
          let instance: number | undefined;
          try {
            instance = lookup.get(pointer);
          } finally {
            engineProbe.pathRead = undefined;
          }
          listener({
            pointer,
            reader: engineProbe.pathReader ?? 'unlabeled',
            instance,
            steps: counts.steps,
            routeBuilds: counts.routeBuilds,
            routeEntries: counts.routeEntries,
          });
          return instance;
        },
      };
    };
    return { ...actual, createInstancesByPath };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/collectExhaustedMembers',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/collectExhaustedMembers')
      >();
    const collectExhaustedMembers: typeof actual.collectExhaustedMembers = (
      ...args
    ) =>
      readAs('exhaustedMembers', () => actual.collectExhaustedMembers(...args));
    return { ...actual, collectExhaustedMembers };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/utils/selectProjectedChildren',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/utils/selectProjectedChildren')
      >();
    const selectProjectedChildren: typeof actual.selectProjectedChildren = (
      ...args
    ) => {
      const counts = engineProbe.pathRead;
      if (!counts) return actual.selectProjectedChildren(...args);
      counts.steps++;
      counts.segments = 0;
      try {
        return actual.selectProjectedChildren(...args);
      } finally {
        const built = counts.segments - 1;
        counts.segments = undefined;
        if (built > 0) {
          counts.routeBuilds++;
          counts.routeEntries += built;
        }
      }
    };
    return { ...actual, selectProjectedChildren };
  },
);

vi.mock('@/schema-form/helpers/jsonPointer', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/schema-form/helpers/jsonPointer')>();
  const readFormattedPointerSegment: typeof actual.readFormattedPointerSegment =
    (...args) => {
      const counts = engineProbe.pathRead;
      if (counts?.segments !== undefined) counts.segments++;
      return actual.readFormattedPointerSegment(...args);
    };
  return { ...actual, readFormattedPointerSegment };
});

/** Run a reader of the path lookup with its label set, restoring the enclosing label after. */
function readAs<Result>(reader: string, read: () => Result): Result {
  const enclosing = engineProbe.pathReader;
  engineProbe.pathReader = reader;
  try {
    return read();
  } finally {
    engineProbe.pathReader = enclosing;
  }
}
