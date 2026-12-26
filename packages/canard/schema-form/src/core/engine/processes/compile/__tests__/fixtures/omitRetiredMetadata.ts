import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/** Members the blueprint no longer has, by the address of the record that held them. `#` stands for a position. */
const RETIRED: readonly (readonly [
  record: RegExp,
  names: readonly string[],
])[] = [
  [/^\/graph$/, ['dependencies']],
  [/^\/capabilities$/, ['hasState', 'hasDependencies', 'hasDerive']],
  [/\/childEntries\/#$/, ['hostPath']],
  [/\/declarations\/#$/, ['hostPath', 'isInherited']],
  [/^\/graph\/fragments\/#$/, ['context', 'inheritedOverlays']],
  [/\/gates\/#$/, ['evaluationReads']],
];

/**
 * Copy a pinned capture without the metadata the blueprint no longer has. Everything else stays, also members of the
 * same name on other records, such as the host path of a fragment.
 * @param pinned - A capture of the former blueprint, as JSON.
 * @param address - The address of the value in the capture.
 * @returns The capture the current blueprint is compared with.
 */
export function omitRetiredMetadata(pinned: unknown, address = ''): unknown {
  if (isArray(pinned))
    return pinned.map((value) => omitRetiredMetadata(value, address + '/#'));
  if (!isPlainObject(pinned)) return pinned;
  const names = RETIRED.flatMap(([record, retired]) =>
    record.test(address) ? retired : [],
  );
  return Object.fromEntries(
    Object.entries(pinned)
      .filter(([name]) => !names.includes(name))
      .map(([name, value]) => [
        name,
        omitRetiredMetadata(value, address + '/' + name),
      ]),
  );
}
