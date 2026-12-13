import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/constants/declaration';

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
import { validateChildTargets } from './validateChildTargets';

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
  const entries = typeof schema === 'object' ? cache?.get(schema) : undefined;
  const cached = entries?.find(
    (entry) =>
      entry.isTerminal === options.isTerminal &&
      entry.isAtomic === options.isAtomic,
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
    capabilities: {
      isBranchless: true,
      hasExpressions: false,
      hasDerive: false,
      hasWatch: false,
    },
    schema,
    options,
    nodes: [],
    fragments: [],
    declarationId: 0,
    declarationOwners: undefined,
    templates: new Map(),
    constructing: new Map(),
  };
  const [root] = buildNodes(
    context,
    [
      {
        schema,
        schemaPath: $.Fragment,
        context: DECLARATION_CONTEXT_CONJUNCTION,
        role: DECLARATION_ROLE_DECLARATION,
        gates: [],
        order: [],
      },
    ],
    $.Root,
  );
  if (context.hasChildTargets) validateChildTargets(context);
  const expressions =
    context.capabilities.hasExpressions || context.capabilities.hasWatch
      ? compileBlueprintExpressions(context)
      : [];
  for (let index = 0; index < context.nodes.length; index++) {
    const node = context.nodes[index];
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
      Object.freeze(fragment.children);
      Object.freeze(fragment);
    }
  const result: Blueprint = {
    capabilities: context.capabilities,
    isAtomic: options.isAtomic,
    schema,
    root,
    nodes: context.nodes,
    fragments: context.fragments,
    expressions,
  };
  if (context.hasRecursiveShapes)
    Object.defineProperties(result, {
      nodes: { enumerable: true, get: () => context.nodes },
      fragments: { enumerable: true, get: () => context.fragments },
    });
  if (context.resourceIndex)
    Object.defineProperty(result, 'resourceIndex', {
      value: context.resourceIndex,
    });
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(context.capabilities);
    if (!context.hasRecursiveShapes) {
      Object.freeze(context.nodes);
      Object.freeze(context.fragments);
    }
    if (!context.capabilities.hasExpressions && !context.capabilities.hasWatch)
      Object.freeze(expressions);
    Object.freeze(result);
  }
  context.isPublished = true;
  if (typeof schema === 'object' && cache) {
    const entry: BlueprintCacheEntry = {
      blueprint: result,
      isTerminal: options.isTerminal,
      isAtomic: options.isAtomic,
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
