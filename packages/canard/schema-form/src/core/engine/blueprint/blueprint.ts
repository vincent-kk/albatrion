import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { buildNodes } from './buildNodes';
import { collectBlueprintWarnings } from './collectBlueprintWarnings';
import { compileBlueprintExpressions } from './compileBlueprintExpressions';
import type { AnalysisContext } from './types/analysis';
import type {
  Blueprint,
  BlueprintCacheEntry,
  BlueprintOptions,
} from './types/blueprint';
import type { BlueprintSchema } from './types/schema';
import { replayBlueprintDiagnostics } from './utils/diagnostics/replayBlueprintDiagnostics';
import { markCandidateDescendants } from './utils/features/markCandidateDescendants';
import { markInactiveValueNodes } from './utils/features/markInactiveValueNodes';
import { markKeepDescendants } from './utils/features/markKeepDescendants';
import { buildFixedFirstLoadPlan } from './utils/staticFirst/buildFixedFirstLoadPlan';
import { validateChildTargets } from './validateChildTargets';
import { validateShape } from './validateShape';

/** Shared options for a build without injected predicates, collector, or cache. */
const DEFAULT_BLUEPRINT_OPTIONS: BlueprintOptions = {};

/**
 * Analyze authored schema data into an immutable, finite declaration graph.
 * @param schema - Authored root, retained by reference and never mutated
 * @param options - Injected renderer predicates, diagnostics, and caller-owned cache
 * @returns The stable blueprint for this root, shape analysis and predicate identity
 */
export const blueprint = (
  schema: BlueprintSchema,
  options: BlueprintOptions = DEFAULT_BLUEPRINT_OPTIONS,
): Blueprint => {
  const { cache } = options;
  const deferRecursiveShape = options.deferRecursiveShape === true;
  const bindUnionChildren = options.bindUnionChildren === true;
  const entries = typeof schema === 'object' ? cache?.get(schema) : undefined;
  const cached = entries?.find(
    (entry) =>
      entry.isTerminal === options.isTerminal &&
      entry.isAtomic === options.isAtomic &&
      (entry.deferRecursiveShape === true) === deferRecursiveShape &&
      (entry.bindUnionChildren === true) === bindUnionChildren,
  );
  if (cached) {
    replayBlueprintDiagnostics(
      cached,
      options.collect,
      collectBlueprintWarnings,
    );
    return cached.blueprint;
  }
  const context: AnalysisContext = {
    hasChildTargets: false,
    isStaticFirstLoad: true,
    hasTemplateRecursion: false,
    capabilities: {
      isBranchless: true,
      hasExpressions: false,
      hasDerive: false,
      hasWatch: false,
      hasState: false,
      hasDependencies: false,
    },
    schema,
    options,
    nodes: [],
    fragments: [],
    declarationId: 0,
    declarationOwners: undefined,
    templates: new Map(),
    constructing: new Map(),
    declarationInputs: new Map(),
    dependencies: undefined,
  };
  const [root] = buildNodes(
    context,
    [
      {
        schema,
        schemaPath: $.Fragment,
        context: 'conjunction',
        role: 'declaration',
        gates: [],
        order: [],
        isInherited: false,
        hostPath: $.Root,
      },
    ],
    $.Root,
  );
  if (context.hasTemplateRecursion && !options.deferRecursiveShape)
    validateShape(context);
  if (context.hasChildTargets) validateChildTargets(context);
  markCandidateDescendants(context.nodes);
  markKeepDescendants(context.nodes);
  if (context.hasInactiveValues) markInactiveValueNodes(context.nodes);
  const expressions =
    context.capabilities.hasExpressions || context.capabilities.hasWatch
      ? compileBlueprintExpressions(context)
      : [];
  for (let index = 0; index < context.nodes.length; index++) {
    const node = context.nodes[index];
    if (
      node.kind === 'virtual' ||
      node.kind === 'union' ||
      ((node.kind === 'object' || node.kind === 'array') &&
        node.strategy !== 'branch')
    )
      context.isStaticFirstLoad = false;
    if (process.env.NODE_ENV !== 'production') {
      Object.freeze(node.childEntries);
      Object.freeze(node);
    }
  }
  if (process.env.NODE_ENV !== 'production')
    for (let index = 0; index < context.fragments.length; index++) {
      const fragment = context.fragments[index];
      Object.freeze(fragment.declares);
      Object.freeze(fragment.overlays);
      Object.freeze(fragment.inheritedOverlays);
      Object.freeze(fragment.children);
      Object.freeze(fragment);
    }
  Object.defineProperty(context.capabilities, 'hasAliasedDependencies', {
    value:
      context.hasTemplateAliases === true &&
      context.capabilities.hasDependencies,
  });
  Object.defineProperty(context.capabilities, 'hasLeafItems', {
    value: context.hasLeafItems === true,
  });
  const result: Blueprint = {
    capabilities: context.capabilities,
    isAtomic: options.isAtomic,
    isTerminal: options.isTerminal,
    schema,
    root,
    nodes: context.nodes,
    fragments: context.fragments,
    dependencies: context.dependencies ?? Object.create(null),
    expressions,
  };
  if (context.resourceIndex)
    Object.defineProperty(result, 'resourceIndex', {
      value: context.resourceIndex,
    });
  const fixedFirstLoadPlan = buildFixedFirstLoadPlan(
    result,
    context.isStaticFirstLoad,
  );
  if (fixedFirstLoadPlan)
    Object.defineProperty(result, 'fixedFirstLoadPlan', {
      value: fixedFirstLoadPlan,
    });
  Object.defineProperty(result, 'isStaticFirstLoadEligible', {
    value:
      context.isStaticFirstLoad &&
      context.capabilities.isBranchless &&
      !context.capabilities.hasExpressions &&
      !context.capabilities.hasDerive &&
      !context.capabilities.hasWatch &&
      !context.capabilities.hasState &&
      !context.capabilities.hasDependencies,
  });
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(context.capabilities);
    Object.freeze(context.nodes);
    Object.freeze(context.fragments);
    Object.freeze(result.dependencies);
    if (!context.capabilities.hasExpressions && !context.capabilities.hasWatch)
      Object.freeze(expressions);
    Object.freeze(result);
  }
  if (typeof schema === 'object' && cache) {
    const entry: BlueprintCacheEntry = {
      blueprint: result,
      isTerminal: options.isTerminal,
      isAtomic: options.isAtomic,
      deferRecursiveShape,
      bindUnionChildren,
      collectors: new WeakSet(),
    };
    replayBlueprintDiagnostics(
      entry,
      options.collect,
      collectBlueprintWarnings,
    );
    cache.set(schema, entries ? [...entries, entry] : [entry]);
  } else collectBlueprintWarnings(result, options.collect);
  return result;
};
