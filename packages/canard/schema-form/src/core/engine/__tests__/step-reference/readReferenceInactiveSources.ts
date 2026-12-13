import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { arrayItemTemplate } from './arrayItemTemplate';
import { arraySlots } from './arraySlots';
import { isRecord } from './isRecord';
import type { Field, Reading, Slot, Template, Value } from './types';

// A checkpoint can be replayed from a structured clone of its published readings.
type ListedReading = Reading & {
  /** Layout rank and composed value for the inactive listing only. */
  inactiveEntry?: { order: number; value: Value };
};

/**
 * Project reference-owned kept data to a flat list shared by the live owners.
 * @param readings - Readings of this endpoint, including inactive slots.
 * @returns The outermost retained values in layout order.
 */
export function readReferenceInactiveSources(
  readings: ReadonlyMap<string, Reading>,
): Map<string, unknown> {
  return new Map(
    [...readings]
      .flatMap(([path, reading]) => {
        const entry = (reading as ListedReading).inactiveEntry;
        return entry ? [{ path, ...entry }] : [];
      })
      .sort((left, right) => left.order - right.order)
      .map(({ path, value }) => [path, value]),
  );
}

/**
 * Attach the layout-ordered listing contributions to the addressed readings.
 * @param fields - Current retained storage in parent-first layout order.
 * @param readings - Addressed readings with the committed liveness.
 */
export function publishReferenceInactiveSources(
  fields: readonly Field[],
  readings: ReadonlyMap<string, Reading>,
): void {
  const covered = new Set<Field>();
  for (const [order, field] of fields.entries()) {
    const { parent, path, slot, template } = field;
    const reading: ListedReading | undefined = readings.get(path);
    const isAddressed = reading?.instance === slot.instance;
    if (isAddressed) delete reading.inactiveEntry;
    if (parent && covered.has(parent)) {
      covered.add(field);
      continue;
    }
    if (!parent || template.virtualMembers || !isAddressed) continue;
    if (reading.isLive) {
      if (reading.strategy === 'terminal') covered.add(field);
      continue;
    }
    // DEFINITION.md LISTING: a hidden boundary contributes once, with its whole kept value.
    covered.add(field);
    const value = composeKeptValue(template, slot);
    if (value !== undefined) reading.inactiveEntry = { order, value };
  }
}

/**
 * Fold retained portions, including embedded terminal data, without reading controls.
 * @param template - Layout declaring the order of names and items at this address.
 * @param slot - Storage for portions that have been split into writable fields.
 * @param embedded - Portion carried as plain data by a whole container.
 * @returns The raw kept presentation, or undefined when no data survives.
 */
function composeKeptValue(
  template: Template | undefined,
  slot?: Slot,
  embedded?: Value,
): Value {
  const raw = slot?.raw === undefined ? embedded : slot.raw;
  if (!template || (!slot && raw === undefined)) return raw;
  const record = isRecord(raw) ? raw : undefined;
  const entries: [string, Value][] = [];
  for (const [name, childTemplate] of template.properties) {
    const portion =
      record && hasOwnProperty(record, name) ? record[name] : undefined;
    const value = composeKeptValue(
      childTemplate,
      slot?.children.get(name),
      portion,
    );
    if (value !== undefined) entries.push([name, value]);
  }

  // DEFINITION.md LISTING: surviving child data displaces a rejected own source.
  if (entries.length && !record) return Object.fromEntries(entries);
  const array = isArray(raw) ? raw : undefined;
  // decisions.md: “The length of an array is the array's”.
  const extent = slot?.itemCount ?? array?.length ?? 0;
  if (array || extent > 0) {
    const items = slot && arraySlots(slot);
    return Array.from({ length: extent }, (_, index) =>
      composeKeptValue(
        arrayItemTemplate(template, index),
        items?.get(String(index)),
        array?.[index],
      ),
    );
  }
  if (!record) return raw;

  // DEFINITION.md LISTING: declared keys precede undeclared keys in stored order.
  for (const [name, value] of Object.entries(record))
    if (!template.properties.has(name) && value !== undefined)
      entries.push([name, value]);
  return Object.fromEntries(entries);
}
