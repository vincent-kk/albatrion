import { createRepeatCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createRepeatCounter';

import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import type {
  AnalysisContext,
  ConstructionPath,
  MutableNode,
  WaitingLayout,
} from '../../types/analysis';
import { deferNodeChildren } from './children/deferNodeChildren';
import { createUnmetReader } from './layOutTemplates/createUnmetReader';
import { isRecurring } from './references/isRecurring';

/** The first error of one layout, with what it told the collector. */
interface LayoutFailure {
  /** Thrown when the authored order comes to the layout. */
  readonly error: unknown;
  /** Reported before it. */
  readonly diagnostics: readonly BlueprintDiagnostic[];
}

/** What the authored order comes to next: the slots that a layout asked for, one after the other, or the error that ended it. */
type Turn =
  | {
      readonly slots: readonly (readonly MutableNode[])[];
      /** The slot that has the next turn. */
      next: number;
      /** The way to them; absent for the root. */
      readonly above?: ConstructionPath;
    }
  | { readonly failure: LayoutFailure };

/**
 * Build the templates of a form level by level, so that each is laid out where its shortest way meets it. The nodes, and the
 * error that is told of several, come in the authored order nevertheless: each template before what stands below it, and all of
 * that before the next template. Where the first place in that order combines its inputs in another order than the place the
 * levels met first, it is laid out as well.
 * A slot whose variant is laid out elsewhere waits for a reader. Its fields can have other kinds there, because kinds follow from
 * the order and from which declarations always apply, and so can bring what no level has met. While something is left unmet, the
 * slots that wait are laid out as well, each arrangement once.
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

  /** Build the children of a template, and keep the error that ends it. */
  function layOut(
    node: MutableNode,
    { populate, built, arrangement }: WaitingLayout,
  ): void {
    laidOut.add(arrangement);
    context.built = built;
    try {
      populate(node);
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
  /** Whether a slot stands in the order, by the number its first template was built with. */
  const isEnrolled: boolean[] = [];
  const arranged = new Set<string>();
  const laidOut = new Set<string>();
  /** The slots that wait for a reader, in the order they came to their turn. */
  const waitingSlots: [slot: readonly MutableNode[], way: ConstructionPath][] = [];
  const postponed: [slot: readonly MutableNode[], way: ConstructionPath][] = [];
  /** The next turn is that of the last entry. A list, because a chain of definitions is deeper than the calls a host allows. */
  const turns: Turn[] = [{ slots: [roots], next: 0 }];

  /** Put the templates of a slot at the end of the order, unless they stand in it. Tells whether they were new. */
  function enroll(slot: readonly MutableNode[]): boolean {
    const { id } = slot[0];
    if (isEnrolled[id]) return false;
    isEnrolled[id] = true;
    for (const node of slot) ordered.push(node);
    return true;
  }

  /** Lay out all templates of a slot that has its turn already. */
  function layOutSlot(slot: readonly MutableNode[]): void {
    for (const node of slot) {
      const layout = layouts.get(node);
      if (layout) layOut(node, layout);
    }
    layOutLevels();
  }

  /** Give what the layout of a slot built the next turns, and after them the error that ended the layout. */
  function arrangeChildren(
    slot: readonly MutableNode[],
    above: ConstructionPath,
  ): void {
    for (let index = slot.length - 1; index >= 0; index--) {
      const failure = failures.get(slot[index]);
      if (failure) turns.push({ failure });
      const slots = layouts.get(slot[index])?.built;
      if (slots) turns.push({ slots, next: 0, above });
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
    const defer = () => void waitingSlots.push([slot, way]);
    const first = known.get(variant);
    if (isRecurring(context, layout, above)) {
      if (first === slot) postponed.push([slot, way]);
      else defer();
      return;
    }
    const isArranged = arranged.has(variant);
    arranged.add(variant);
    if (first === slot) return arrangeChildren(slot, way);
    if (isArranged) return defer();
    if (first?.some((node) => layouts.get(node)?.arrangement === arrangement)) {
      defer();
      // What is checked on complete templates is told at the place of the one that has the children.
      enroll(first);
      return arrangeChildren(first, way);
    }
    if (!first) introduce(holder, layout);
    layOutSlot(slot);
    arrangeChildren(slot, way);
  }

  /** Take the turns, up to the first failure. */
  function takeTurns(): void {
    for (let turn = turns.at(-1); turn; turn = turns.at(-1)) {
      if ('failure' in turn) {
        turn.failure.diagnostics.forEach((diagnostic) => collect?.(diagnostic));
        throw turn.failure.error;
      }
      if (turn.next < turn.slots.length)
        arrange(turn.slots[turn.next++], turn.above);
      else turns.pop();
    }
  }

  layOutLevels();
  takeTurns();
  for (const [slot, way] of postponed) {
    arrangeChildren(slot, way);
    takeTurns();
  }
  const leavesUnmet = createUnmetReader(context);
  // The list grows while the slots that are laid out bring others that wait.
  for (const [slot, way] of waitingSlots) {
    const layout = layouts.get(slot.find((node) => layouts.has(node))!)!;
    if (laidOut.has(layout.arrangement) || !leavesUnmet()) {
      for (const node of slot) {
        const own = layouts.get(node);
        if (own) deferNodeChildren(context, node, own.populate);
      }
      continue;
    }
    countRepeat(slot[0].declarations.map(({ schemaPath }) => schemaPath));
    layOutSlot(slot);
    arrangeChildren(slot, way);
    takeTurns();
  }
  context.options = options;
  context.built = undefined;
  context.nodes.length = 0;
  for (const node of ordered) node.id = context.nodes.push(node) - 1;
}
