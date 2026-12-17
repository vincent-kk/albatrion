import { atOrBelow } from '../atOrBelow';
import type { Equation } from '../equations';
import { keptSource } from '../keptSource';
import { readStoredCondition } from '../readStoredCondition';
import type { Projection } from '../project';
import type { SolveContext } from '../solve';
import type { Field, Value } from '../types';
import { readsTrailingExtent } from './readsTrailingExtent';

/**
 * Project the canonical inputs of an occurrence, before any member of its loop runs.
 * @param rule - Occurrence that consumes the facts.
 * @param fields - Complete layout including dormant slots.
 * @param projection - Canonical registers plus settled predecessor components.
 * @param context - Incoming memory, write provenance and load settings.
 * @param read - Resolve a projection read, including private closing branches.
 * @param hasTrailingScopes - Whether any installed position has a potentially trimming ancestor.
 * @returns Facts in authored read and layout order.
 */
export function consumedFacts(
  rule: Equation,
  fields: readonly Field[],
  projection: Projection,
  context: SolveContext,
  read: (path: string, target: Field | undefined) => Value,
  hasTrailingScopes: boolean,
): readonly unknown[] {
  const target =
    rule.kind === 'gate'
      ? (rule.branches[0][0]?.field ?? rule.field)
      : rule.field;
  const binding = fields.flatMap((field) => {
    const { path, slot } = field;
    const exposesSource = rule.changes.some((changed) =>
      atOrBelow(changed.path, path),
    );
    const readsContent = rule.reads.some(
      (address, index) =>
        address !== '@' &&
        !(rule.kind === 'gate' && rule.rawConditionInputs.has(index)) &&
        atOrBelow(address, path),
    );
    const readsMask = [target.path, ...rule.reads].some((address) =>
      atOrBelow(path, address),
    );
    const readsExtent =
      hasTrailingScopes &&
      rule.reads.some(
        (address, index) =>
          !(rule.kind === 'gate' && rule.rawConditionInputs.has(index)) &&
          readsTrailingExtent(field, address, projection),
      );
    if (!readsContent && !readsMask && !readsExtent && !exposesSource)
      return [];
    const reading =
      projection.bySlot.get(slot.id) ?? projection.closingChildren.get(slot.id);
    return [
      [
        path,
        slot.id,
        slot.instance,
        slot.nodeType,
        reading?.strategy,
        reading?.isLive,
        reading?.types,
        reading?.omitEmpty,
        reading?.omitTrailingEmpty,
        field.itemIndex,
        field.template.schemaPath,
        ...(exposesSource
          ? // decisions.md: “The length of an array is the array's”.
            [slot.raw, slot.itemCount, slot.isOpaque]
          : []),
        ...(readsExtent ? [reading?.output !== undefined] : []),
        ...(readsContent
          ? [reading?.output, projection.computed.get(slot.id)?.key.declaration]
          : []),
      ],
    ];
  });
  const inputs = rule.reads.map((path, index) => {
    const raw =
      rule.kind === 'gate' ? rule.rawConditionInputs.get(index) : undefined;
    return raw
      ? [
          path,
          raw.slot.id,
          raw.slot.instance,
          ...(rule.kind === 'gate' &&
          rule.storedConditionInputs?.includes(index)
            ? [readStoredCondition(raw, projection)]
            : [
                projection.raw.get(raw.slot.id),
                projection.computed.get(raw.slot.id)?.key.declaration,
              ]),
        ]
      : [path, read(path, target)];
  });
  if (rule.kind === 'gate')
    return [
      inputs,
      binding,
      rule.branches.map((branch) =>
        branch.map(({ field }) => [
          field.path,
          field.slot.id,
          field.slot.instance,
        ]),
      ),
    ];
  const { slot, path } = target;
  const initial = context.loadInitial?.forReadings(projection.readings);
  const load = initial?.covers(path) ? initial : undefined;
  return [
    inputs,
    binding,
    keptSource(slot, true),
    projection.base.get(slot.id),
    projection.terminalSources.has(slot.id),
    projection.closingOutputs.has(slot.id),
    projection.selected.get(slot.id)?.derived?.order,
    projection.selected.get(slot.id)?.defaultOrder,
    context.previous.get(slot.instance)?.isLive,
    context.keys.get(slot.id),
    [...context.whole].some(
      (ancestor) => ancestor !== path && atOrBelow(ancestor, path),
    ),
    context.automatic,
    load?.owns(path),
    load?.read(path),
    context.refusedDefaults?.has(slot.id) ?? false,
    context.closing?.supplied.get(slot),
    context.closing?.replacements?.get(slot),
    context.closing?.openingSources?.get(slot),
    context.closing?.previous?.get(slot.id),
  ];
}
