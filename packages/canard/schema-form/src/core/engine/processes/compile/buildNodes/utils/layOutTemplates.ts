import { createRepeatCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createRepeatCounter';

import type { AnalysisContext, MutableNode } from '../../types/analysis';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import { copyNode } from './children/copyNode';
import { deferNodeChildren } from './children/deferNodeChildren';
import { keepTwoWays } from './declarations/keepTwoWays';

/** The first error of one layout, with what it told the collector. */
interface LayoutFailure {
  readonly error: unknown;
  readonly diagnostics: readonly BlueprintDiagnostic[];
}

/**
 * Build the templates of a form level by level, so that each is laid out where its shortest way meets it. A template repeats an
 * input for every way that brings it, and the ways multiply with each level; a construction that went down first would lay a
 * definition out from lists that grow without measure. The nodes, and the error that is told of several, come in the
 * authored order nevertheless: each template before what stands below it, and all of that before the next template.
 * @param context - Construction state; its templates are complete or wait for a reader afterwards.
 * @param roots - The templates of the root, whose layout waits.
 * @throws The first error in the authored order, or that the definitions meet in too many combinations (`createRepeatCounter`).
 */
export function layOutTemplates(
  context: AnalysisContext,
  roots: readonly MutableNode[],
): void {
  const { options, layouts } = context;
  const { collect } = options;
  const failures = new Map<MutableNode, LayoutFailure>();
  const known = new Map<string, readonly MutableNode[]>();
  const countRepeat = createRepeatCounter();
  let diagnostics: BlueprintDiagnostic[] = [];
  if (collect)
    context.options = { ...options, collect: (diagnostic) => diagnostics.push(diagnostic) };
  for (const [node, layout] of layouts) {
    const first = known.get(layout.variant) ?? layout.siblings;
    if (!known.has(layout.variant)) {
      known.set(layout.variant, first);
      countRepeat(node.declarations.map(({ schemaPath }) => schemaPath));
    }
    const isKnown = first !== layout.siblings;
    const declarations = isKnown ? undefined : keepTwoWays(node.declarations);
    const isSole = declarations === node.declarations;
    if (!isSole) deferNodeChildren(context, node, layout.populate);
    if (!declarations) continue;
    const draft = isSole ? node : copyNode(context, node, declarations);
    if (!isSole) layout.built.push([draft]);
    context.built = layout.built;
    try {
      layout.populate(draft);
    } catch (error) {
      failures.set(node, { error, diagnostics });
      diagnostics = [];
    }
  }
  context.options = options;
  context.built = undefined;
  context.nodes.length = 0;
  const arranged = new Set<MutableNode>();
  const numbered = new Set<MutableNode>();
  /** Number templates and what is below them, up to the first failure. What several share comes with the first of them. */
  function arrange(nodes: readonly MutableNode[]): void {
    if (numbered.has(nodes[0])) return;
    for (const node of nodes) {
      numbered.add(node);
      node.id = context.nodes.push(node) - 1;
    }
    for (const [index, node] of nodes.entries()) {
      const variant = layouts.get(node)?.variant;
      const first = variant === undefined ? undefined : known.get(variant)?.[index];
      if (!first || arranged.has(first)) continue;
      arranged.add(first);
      layouts.get(first)?.built.forEach(arrange);
      const failure = failures.get(first);
      if (!failure) continue;
      failure.diagnostics.forEach((diagnostic) => collect?.(diagnostic));
      throw failure.error;
    }
  }
  arrange(roots);
  layouts.clear();
}
