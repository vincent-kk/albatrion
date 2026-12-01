import { hasOwnProperty } from '@winglet/common-utils/lib';

import { acceptsSource } from './acceptsSource';
import { atOrBelow } from './atOrBelow';
import type { CompiledTemplate } from './compileSchema/compiledTemplate';
import { decodeToken } from './decodeToken';
import { fillMissing } from './fillMissing';
import { isRecord } from './isRecord';
import { loadDefaultEntries } from './loadDefaultEntries';
import { readInitialPortion } from './initialSources/readInitialPortion';
import { templateAtPath } from './templateAtPath';
import type { Reading, Value, Write } from './types';
import { workingOutput } from './workingOutput';

/**
 * Track initialization ownership separately from values written by reacting rules.
 * @param template - Structure for looking up loaded and defaulted entries.
 * @param entries - Snapshot writes whose subtrees load together.
 * @returns The operation-local source channels and their type-directed fill policy.
 */
export function initialSources(
  template: CompiledTemplate,
  entries: readonly Write[],
) {
  const data = workingOutput(template, undefined);
  for (const { path, value } of entries)
    if (value !== undefined) data.write(path, value);
  const defaults = workingOutput(template, undefined);
  const defaultPaths: string[] = [];
  /** Terminal fields have a single protected place, regardless of their contents. */
  const terminal = template.hasTerminals
    ? {
        isTerminal: (path: string) =>
          templateAtPath(template, path)?.isTerminal === true,
      }
    : undefined;
  /** Whether a path is being loaded in this operation. */
  const covers = (path: string) =>
    entries.some((entry) => atOrBelow(entry.path, path));
  /** Whether a type selector can change the protection at this path. */
  const hasValue = (path: string) =>
    covers(path) &&
    (data.read(path) !== undefined || defaults.read(path) !== undefined);
  return { covers, hasValue, read: data.read, forReadings };

  /**
   * Judge every protected portion against the kinds in this Solve or reaction.
   * @param readings - Selected field readings at the point of the fill.
   * @returns A fill policy bound to those readings.
   */
  function forReadings(readings: ReadonlyMap<string, Reading>) {
    /** Check the source before omission or container composition. */
    const acceptsHeld = (path: string, value: Value) =>
      acceptsSource(value, readings.get(path)?.types);
    /** Read loaded and defaulted portions through accepted container ancestors. */
    const readData = (path: string) =>
      readInitialPortion(data.read, path, covers, acceptsHeld);
    const readDefault = (path: string) =>
      readInitialPortion(defaults.read, path, covers, acceptsHeld);
    /** Read both initial channels, preferring compatible loaded portions. */
    const read = (path: string) =>
      fillMissing(
        readData(path),
        readDefault(path),
        { ...terminal, acceptsHeld },
        path,
      );
    /** Report whether the field itself received a protected value. */
    const owns = (path: string) =>
      covers(path) &&
      (acceptsHeld(path, readData(path)) ||
        (acceptsHeld(path, readDefault(path)) &&
          defaultPaths.some((owner) => atOrBelow(owner, path))));
    /** Read the accepted data container or the one established by a default. */
    const installed = (path: string) => {
      const input = readData(path);
      if (acceptsHeld(path, input)) return input;
      const fallback = readDefault(path);
      return acceptsHeld(path, fallback) ? fallback : undefined;
    };
    /** The first accepted list length and any fixed prefix remain available. */
    const limit = (path: string) => {
      const held = installed(path);
      if (Array.isArray(held) && owns(path))
        return Math.max(
          held.length,
          templateAtPath(template, path)?.prefixItems?.length ?? 0,
        );
      return undefined;
    };
    /** Admit schema properties and only the opaque keys in an installed object. */
    const allowsKey = (path: string, key: string, supplied?: Value) => {
      const owner = owns(path) ? installed(path) : supplied;
      return (
        !isRecord(owner) ||
        hasOwnProperty(owner, key) ||
        templateAtPath(template, path)?.properties.has(key) === true
      );
    };
    const shape = { limit, allowsKey, ...terminal, acceptsHeld };
    /** Protect accepted entries and their initialized container shape. */
    const combine = (path: string, proposed: Value) =>
      fillMissing(read(path), proposed, shape, path);
    return {
      read,
      owns,
      combine,
      /** Keep only entries a schema default may fill. */
      defaultEntries: (path: string, value: Value) =>
        loadDefaultEntries(value, read(path), shape, path),
      /** Overlay the new default entries before any rule-produced entries. */
      defaultWrite(path: string, supplied: Value, current: Value) {
        const source = workingOutput(template, supplied);
        return fillMissing(
          supplied,
          current,
          {
            ...terminal,
            allowsKey: (target, key) =>
              allowsKey(target, key, source.read(target.slice(path.length))),
            limit: (target) => {
              const known = limit(target);
              if (known !== undefined) return known;
              const value = source.read(target.slice(path.length));
              if (Array.isArray(value)) {
                const prior = read(target);
                const fixed =
                  templateAtPath(template, target)?.prefixItems?.length ?? 0;
                return Math.max(
                  value.length,
                  fixed,
                  Array.isArray(prior) ? prior.length : 0,
                );
              }
              return undefined;
            },
          },
          path,
        );
      },
      /** Protect entries supplied by a schema default while their kinds accept them. */
      recordDefault(path: string, supplied: Value) {
        if (supplied === undefined) return;
        defaultPaths.push(path);
        defaults.write(
          path,
          fillMissing(
            defaults.read(path),
            supplied,
            { ...terminal, acceptsHeld },
            path,
          ),
        );
      },
      /** Prepare a replacement payload, with absence indicating a blocked write. */
      fill(path: string, proposed: Value): Value {
        if (
          !covers(path) &&
          !entries.some((entry) => atOrBelow(path, entry.path))
        )
          return proposed;
        for (let child = path; child !== ''; ) {
          const separator = child.lastIndexOf('/');
          const parent = child.slice(0, separator);
          const held = installed(parent);
          const token = child.slice(separator + 1);
          const key = decodeToken(token);
          if (held !== undefined && !isRecord(held) && !Array.isArray(held))
            return undefined;
          const length = limit(parent);
          if (
            (length !== undefined && Number(token) >= length) ||
            !allowsKey(parent, key)
          )
            return undefined;
          child = parent;
        }
        const held = read(path);
        const filled = fillMissing(held, proposed, shape, path);
        return filled === held ? undefined : filled;
      },
    };
  }
}
