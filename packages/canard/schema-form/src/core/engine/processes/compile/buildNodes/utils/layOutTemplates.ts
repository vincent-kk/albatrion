import { createRepeatCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createRepeatCounter';

import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import type {
  AnalysisContext,
  ConstructionPath,
  MutableNode,
  WaitingLayout,
} from '../../types/analysis';
import { copyNode } from './children/copyNode';
import { deferNodeChildren } from './children/deferNodeChildren';
import { keepTwoWays } from './declarations/keepTwoWays';
import { isRecurring } from './references/isRecurring';

/** The first error of one layout, with what it told the collector. */
interface LayoutFailure {
  readonly error: unknown;
  readonly diagnostics: readonly BlueprintDiagnostic[];
}

/** What the authored order comes to next: a slot with the way to it, or the error that ends the layout above. */
type Turn =
  | { readonly slot: readonly MutableNode[]; readonly above?: ConstructionPath }
  | { readonly failure: LayoutFailure };

/**
 * Build the templates of a form level by level, so that each is laid out where its shortest way meets it. A template repeats an
 * input for every way that brings it, and the ways multiply with each level; a construction that went down first would lay a
 * definition out from lists that grow without measure. The nodes, and the error that is told of several, come in the
 * authored order nevertheless: each template before what stands below it, and all of that before the next template. Where the
 * first place in that order combines its inputs in another order than the place the levels met first, it is laid out as well.
 * @param context - Construction state; its templates are complete or wait for a reader afterwards.
 * @param roots - The templates of the root, whose layout waits.
 * @throws The first error in the authored order, or that the definitions meet in too many combinations (`createRepeatCounter`).
 */
export function layOutTemplates(
  context: AnalysisContext,
  roots: readonly MutableNode[],
): void {
  const { options, layouts: waiting } = context;
  const { collect } = options;
  const layouts = new Map<MutableNode, WaitingLayout>();
  const failures = new Map<MutableNode, LayoutFailure>();
  const known = new Map<string, readonly MutableNode[]>();
  const countRepeat = createRepeatCounter();
  let diagnostics: BlueprintDiagnostic[] = [];
  if (collect)
    context.options = {
      ...options,
      collect: (diagnostic) => diagnostics.push(diagnostic),
    };

  /** Build the children of a template from two ways to each declaration at most, and keep the error that ends it. */
  function layOut(node: MutableNode, { populate, built }: WaitingLayout): void {
    const declarations = keepTwoWays(node.declarations);
    let draft = node;
    if (declarations !== node.declarations) {
      deferNodeChildren(context, node, populate);
      draft = copyNode(context, node, declarations);
      built.push([draft]);
    }
    context.built = built;
    try {
      populate(draft);
    } catch (error) {
      failures.set(node, { error, diagnostics });
      diagnostics = [];
    }
  }

  /** Make the slot of a template the one that stands for its variant, for the first time. */
  function introduce(
    { declarations }: MutableNode,
    { variant, siblings }: WaitingLayout,
  ): void {
    known.set(variant, siblings);
    countRepeat(declarations.map(({ schemaPath }) => schemaPath));
  }

  /** Lay out each variant that is not known yet where the levels meet it first. */
  function layOutLevels(): void {
    for (const [node, layout] of waiting) {
      waiting.delete(node);
      layouts.set(node, layout);
      const { variant, siblings } = layout;
      if (layout.isRecurring) continue;
      if (!known.has(variant)) introduce(node, layout);
      if (known.get(variant) === siblings) layOut(node, layout);
    }
  }

  const ordered: MutableNode[] = [];
  const numbered = new Set<MutableNode>();
  const arranged = new Set<string>();
  const postponed: [slot: readonly MutableNode[], way: ConstructionPath][] = [];
  /** The next turn is the last entry. A list, because a chain of definitions is deeper than the calls a host allows. */
  const turns: Turn[] = [{ slot: roots }];

  /** Put the templates of a slot at the end of the order, unless they stand in it. Tells whether they were new. */
  function enroll(slot: readonly MutableNode[]): boolean {
    if (numbered.has(slot[0])) return false;
    for (const node of slot) {
      numbered.add(node);
      ordered.push(node);
    }
    return true;
  }

  /** Leave the children of a slot to a reader. */
  function defer(slot: readonly MutableNode[]): void {
    for (const node of slot) {
      const layout = layouts.get(node);
      if (layout) deferNodeChildren(context, node, layout.populate);
    }
  }

  /** Give what the layout of a slot built the next turns, and after them the error that ended the layout. */
  function arrangeChildren(
    slot: readonly MutableNode[],
    above: ConstructionPath,
  ): void {
    for (let index = slot.length - 1; index >= 0; index--) {
      const failure = failures.get(slot[index]);
      if (failure) turns.push({ failure });
      const built = layouts.get(slot[index])?.built ?? [];
      for (let child = built.length - 1; child >= 0; child--)
        turns.push({ slot: built[child], above });
    }
  }

  /** Put the templates of a slot next in order. The first slot of a variant ranks its layout. */
  function arrange(
    slot: readonly MutableNode[],
    above?: ConstructionPath,
  ): void {
    if (!enroll(slot)) return;
    const holder = slot.find((node) => layouts.has(node));
    const layout = holder && layouts.get(holder);
    if (!layout) return;
    const { shape, variant, arrangement } = layout;
    const way: ConstructionPath = { shape, variant, above };
    const first = known.get(variant);
    if (isRecurring(context, layout, above)) {
      if (first === slot) postponed.push([slot, way]);
      else defer(slot);
      return;
    }
    const isArranged = arranged.has(variant);
    arranged.add(variant);
    if (first === slot) return arrangeChildren(slot, way);
    if (isArranged) return defer(slot);
    if (first?.some((node) => layouts.get(node)?.arrangement === arrangement)) {
      defer(slot);
      // What is checked on complete templates is told at the place of the one that has the children.
      enroll(first);
      return arrangeChildren(first, way);
    }
    if (!first) introduce(holder, layout);
    for (const node of slot) {
      const own = layouts.get(node);
      if (own) layOut(node, own);
    }
    layOutLevels();
    arrangeChildren(slot, way);
  }

  /** Take the turns, up to the first failure. */
  function takeTurns(): void {
    for (let turn = turns.pop(); turn; turn = turns.pop()) {
      if ('slot' in turn) {
        arrange(turn.slot, turn.above);
        continue;
      }
      turn.failure.diagnostics.forEach((diagnostic) => collect?.(diagnostic));
      throw turn.failure.error;
    }
  }

  layOutLevels();
  takeTurns();
  for (const [slot, way] of postponed) {
    arrangeChildren(slot, way);
    takeTurns();
  }
  context.options = options;
  context.built = undefined;
  context.nodes.length = 0;
  for (const node of ordered) node.id = context.nodes.push(node) - 1;
}
