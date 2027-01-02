import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Nullable, PartialBy } from '@aileron/declare';

import {
  JSONPointer as $,
  appendFormattedSegment,
  formatSegment,
} from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_LOAD,
} from '@/schema-form/constants/formError';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';

import { FormWarningCode } from '../../../errors';
import type { PendingFormErrorRecord } from '../../../errors';
import type {
  Behavior,
  Blueprint,
  BlueprintChildEntry,
  BlueprintNode,
  BlueprintSchema,
  FieldNodeRuntime,
  NodeStrategy,
  Validator,
} from '../../engine';
import {
  PathKeyedSet,
  attachEngineBinding,
  collectBlueprintWarnings,
  compileEntryGuards,
  createFormErrorRecord,
  listGates,
  mergeEffectiveSchema,
  readValidationEntry,
  selectBehavior,
} from '../../engine';
import { BLUEPRINT_CHILD_ENTRY_NODE_KEY } from '../constants/fieldNodeBinding';
import { FieldNode as RuntimeFieldNode } from '../runtime/FieldNode';
import type {
  ArrayNode,
  FieldNode,
  InferFieldNode,
  NodeSurface,
} from '../type';

/** Annotates the lazily created `pendingWarningRecords`; an argument-less `new Map()` would be `Map<any, any>`. */
type PendingWarningRecords = Map<string, PendingFormErrorRecord>;

/** Empty active-declaration list: only ungated contributions apply. */
const NO_ACTIVE_DECLARATION_IDS: readonly number[] = EMPTY_ARRAY;

/**
 * Kind-independent public node shape the runtime class is checked against at compile time.
 * One class serves every kind, so the kind union and the members returning nodes are checked by `surface.test.ts` instead.
 */
type RuntimeNodeSurface = Omit<
  NodeSurface<FieldNode['type'], FieldNode['strategy'], unknown, unknown, null>,
  'rootNode' | 'parentNode' | 'children' | 'find' | 'findNodes' | 'visitSubtree'
>;

/** Array verbs every runtime node carries; non-array kinds reject them at call time. */
type RuntimeArrayVerbs = Pick<
  ArrayNode,
  'push' | 'pop' | 'update' | 'remove' | 'insert' | 'clear'
>;

/** Runtime fields the factory fills when the seed omits them: path-indexed stores and an empty context. */
type SeededRuntimeFields = 'misfitPaths' | 'context';

/** Tree inputs before the factory attaches its analysis and real creator. */
export type FieldNodeRuntimeSeed = PartialBy<
  Omit<
    FieldNodeRuntime<unknown>,
    | 'blueprint'
    | 'nodeFactory'
    | 'chainRoot'
    | 'inputEmissions'
    | 'heldInputEmissions'
    | 'formExternalErrorGroups'
    | 'visitBatchEntry'
    | 'validationTargets'
    | 'validationChangedNodes'
    | 'unboundValidationErrors'
    | 'verdict'
    | 'issueChanges'
    | 'unboundValidationChangedNodes'
    | 'unboundExternalErrors'
    | 'combinedUnboundErrors'
    | 'globalStateCounts'
    | 'globalState'
    | 'deliveries'
    | 'revisionNodes'
    | 'queuedNonSettleEvents'
    | 'validationPendingTargets'
    | 'activeValidationRun'
    | 'revealBaselineNodes'
    | 'revealPolicy'
    | 'revealWriteSequence'
    | 'revealReleaseVersion'
    | 'revealReleaseListeners'
    | 'revealBaselineGeneration'
    | 'isRevealDropOwed'
    | 'revealDropTask'
    | 'validator'
  >,
  SeededRuntimeFields
>;

/**
 * Create one record from a bound child or the root template.
 * @param entry - The child entry, which names the record, or the root template.
 * @param parent - The record above it, or null for the root.
 * @param runtime - The tree it joins.
 * @param template - The template that its first reading selected.
 * @param strategy - The strategy of that reading, for which the template has a row.
 * @returns The record, with a list of children where it branches.
 * @throws Error when the template has no row for the strategy.
 */
const createFieldNode = (
  entry: BlueprintChildEntry | BlueprintNode,
  parent: Nullable<RuntimeFieldNode>,
  runtime: FieldNodeRuntime<RuntimeFieldNode>,
  template: BlueprintNode,
  strategy: NodeStrategy,
): RuntimeFieldNode => {
  const name = BLUEPRINT_CHILD_ENTRY_NODE_KEY in entry ? entry.name : EMPTY_STRING;
  const escapedName = formatSegment(name);
  const path = parent
    ? appendFormattedSegment(parent.path, escapedName)
    : $.Root;
  const depth = parent ? parent.depth + 1 : 0;
  const row = selectBehavior(template, strategy);
  if (!row) throw new Error(`Missing behavior for ${template.kind}/${strategy}`);
  const behavior: Behavior<RuntimeFieldNode> = row;
  const isBranch = strategy === NODE_STRATEGY_BRANCH;
  return new RuntimeFieldNode(
    behavior,
    runtime,
    template,
    parent,
    name,
    escapedName,
    path,
    depth,
    isBranch ? {} : null,
    isBranch ? [] : null,
    mergeEffectiveSchema(template, NO_ACTIVE_DECLARATION_IDS, {
      mode: EFFECTIVE_SCHEMA_MODE_RUNTIME,
      isAtomic: runtime.blueprint?.isAtomic,
      inputs: runtime.blueprint?.inputs,
    }),
    {},
  );
};

/** Bind the one per-tree runtime creator and instantiate its root record. */
export function fieldNodeFactory<Schema extends BlueprintSchema>(
  analysis: Blueprint & { readonly schema: Schema },
  runtimeSeed: FieldNodeRuntimeSeed,
  validator?: Validator,
): InferFieldNode<Schema>;
export function fieldNodeFactory(
  analysis: Blueprint,
  runtimeSeed: FieldNodeRuntimeSeed,
  validator?: Validator,
): FieldNode;
export function fieldNodeFactory(
  analysis: Blueprint,
  runtimeSeed: FieldNodeRuntimeSeed,
  validator?: Validator,
): RuntimeNodeSurface {
  // The spread stays first so V8 clones the seed on its fast path.
  const runtime: FieldNodeRuntime<RuntimeFieldNode> = {
    ...runtimeSeed,
    committedDeclarationIds: runtimeSeed.committedDeclarationIds,
    isRevisionObserved: runtimeSeed.isRevisionObserved,
    inputEmissions: undefined,
    heldInputEmissions: undefined,
    pendingPublication: undefined,
    misfitPaths: runtimeSeed.misfitPaths ?? new PathKeyedSet(),
    globalStateCounts: new Map(),
    globalState: {},
    validator,
    context: runtimeSeed.context ?? {},
    blueprint: analysis,
    nodeFactory: createFieldNode,
    entryDepth: 0,
    feedbackBudget: 0,
    observerDepth: 0,
    batchDepth: 0,
  };
  if (runtime.errorReporter?.hasConsumer())
    collectBlueprintWarnings(analysis, (diagnostic) => {
      const record = createFormErrorRecord(true, diagnostic);
      if (record) {
        const records: PendingWarningRecords =
          (runtime.pendingWarningRecords ??= new Map());
        records.set(
          JSON.stringify([
            record.code,
            diagnostic.schemaPath,
            diagnostic.details.keyword ?? diagnostic.details.propertyName ?? EMPTY_STRING,
          ]),
          record,
        );
      }
    });
  const authoredSchema = analysis.schema;
  if (
    process.env.NODE_ENV !== 'production' &&
    validator?.dialect &&
    authoredSchema !== null &&
    typeof authoredSchema === 'object' &&
    typeof authoredSchema.$schema === 'string' &&
    validator.dialect !== authoredSchema.$schema &&
    validator.dialect.replace(/#$/, EMPTY_STRING) !==
      authoredSchema.$schema.replace(/#$/, EMPTY_STRING)
  ) {
    const record = createFormErrorRecord(
      true,
      FormWarningCode.DialectMismatch,
      FORM_ERROR_LEVEL_WARNING,
      () =>
        `Validator dialect ${validator.dialect} differs from schema ${authoredSchema.$schema}`,
      {
        origin: FORM_ERROR_ORIGIN_LOAD,
        schemaPath: '#/$schema',
        details: {
          dialect: validator.dialect,
          $schema: authoredSchema.$schema,
        },
      },
    );
    if (record) {
      if (runtime.errorReporter?.hasConsumer())
        runtime.errorReporter.report(record);
      else console.warn(record.code, record.message, record.details);
    }
  }
  if (
    validator &&
    process.env.NODE_ENV !== 'production' &&
    analysis.schema !== null &&
    typeof analysis.schema === 'object' &&
    analysis.nodes.some(
      (node) =>
        node.declarations.some((declaration) =>
          listGates(declaration.gates).some((gate) => gate.kind === GATE_KIND_IF),
        ) ||
        node.childEntries.some((child) =>
          child.declarations.some((declaration) =>
            listGates(declaration.gates).some((gate) => gate.kind === GATE_KIND_IF),
          ),
        ),
    )
  )
    compileEntryGuards(
      readValidationEntry(validator, analysis.schema),
      validator,
      analysis,
    );
  // The root is there before its first reading, so only here a strategy has to be chosen without one.
  const root = createFieldNode(
    analysis.root,
    null,
    runtime,
    analysis.root,
    analysis.root.strategyCapability.kind !== NODE_STRATEGY_TERMINAL &&
      selectBehavior(analysis.root, NODE_STRATEGY_BRANCH)
      ? NODE_STRATEGY_BRANCH
      : NODE_STRATEGY_TERMINAL,
  ) satisfies RuntimeArrayVerbs;
  attachEngineBinding(root);
  return root;
}
