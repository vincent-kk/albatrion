import type { BoundDeclaration } from '../../../types/boundDeclaration';
import type { ProjectedField } from '../../../types/projectedField';
import { interpretValue } from '../../../utils/projection/interpretValue';
import { projectionObservation } from './projectionObservation';

/**
 * Snapshot all projected addresses in order, including the latent equation routes.
 * @param label - Identify the consumer and Solve position
 * @param root - Projection at that boundary
 */
export function recordProjection(label: string, root: ProjectedField): void {
  const readings: unknown[] = [];
  const pending = [root];
  while (pending.length) {
    const field = pending.pop();
    if (!field) break;
    const describe = (declarations: readonly BoundDeclaration[]) =>
      declarations.map(({ id, schemaPath, role, controlHost }) => [
        id,
        schemaPath,
        role,
        controlHost,
      ]);
    readings.push([
      field.pointer,
      field.isLive,
      field.strategy,
      field.types,
      field.inactiveKind,
      field.hasTypeConflict,
      field.isMisfit,
      field.isRequired,
      field.hasChildLayout,
      field.canEditArray,
      field.isSuppliedByFormula,
      field.hasSplitLayout,
      field.isDormantLayout,
      field.arrayTemplate,
      field.rank,
      field.array,
      field.origin,
      field.recursion,
      field.derivedChoice?.schemaPath,
      field.defaultChoice?.rule.schemaPath,
      field.schemaPath,
      field.source.slot,
      field.source.instance,
      field.source.storage,
      field.transition?.returning?.root.slot,
      field.opening?.source.slot,
      field.isClosing,
      describe(field.declarations),
      describe(field.selected),
      describe(field.facets),
      field.children.map(({ pointer }) => pointer),
      field.equationChildren?.map(({ pointer }) => pointer),
      recordValue(field.held),
      recordValue(field.raw),
      recordValue(field.value),
      recordValue(field.output),
      recordValue(field.closureValue),
      recordValue(field.terminalSource?.value),
    ]);
    // Acceptance is inspected independently without assigning a new identity to its result.
    readings.push(interpretValue(field.raw, field.types));
    pending.push(...(field.equationChildren ?? field.children).toReversed());
  }
  projectionObservation.readings.push([
    projectionObservation.solves,
    label,
    readings,
  ]);
}

/**
 * Capture value and reference use together, including own keys in their iteration order.
 * @param value - One data channel of a projected field
 * @param ancestors - References already being enumerated for this channel
 * @returns An immutable structural and identity reading
 */
function recordValue(value: unknown, ancestors = new Set<object>()): unknown {
  if (
    value === null ||
    (typeof value !== 'object' && typeof value !== 'function')
  )
    return value;
  const ids = projectionObservation.identities;
  const identity = ids.get(value) ?? ids.size;
  ids.set(value, identity);
  if (ancestors.has(value)) return { identity };
  if (typeof value === 'function') return { identity, callable: true };
  if (value instanceof Date) return { identity, date: value.getTime() };
  if (value instanceof Map || value instanceof Set)
    return { identity, kind: value.constructor.name, size: value.size };
  ancestors.add(value);
  const entries = Object.keys(value).map((key) => [
    key,
    recordValue(Reflect.get(value, key), ancestors),
  ]);
  ancestors.delete(value);
  return {
    identity,
    length: Array.isArray(value) ? value.length : undefined,
    entries,
  };
}
