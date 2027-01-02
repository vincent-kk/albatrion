import { hasOwnProperty } from '@winglet/common-utils/lib';

import { acceptsSource } from './acceptsSource';
import { atOrBelow } from './atOrBelow';
import type { CompiledTemplate } from './compileSchema/compiledTemplate';
import { decodeToken } from './decodeToken';
import { fillMissing } from './fillMissing';
import { readInitialPortion } from './initialSources/readInitialPortion';
import { isRecord } from './isRecord';
import { loadDefaultEntries } from './loadDefaultEntries';
import { readInput } from './readInput';
import type { OpeningSource } from './settleInput/openingSource';
import { templateAtPath } from './templateAtPath';
import type { Reading, Value, Write } from './types';
import { workingOutput } from './workingOutput';

/**
 * Track initialization ownership separately from values written by reacting rules.
 * @param template - Structure for looking up loaded and defaulted entries.
 * @param entries - Snapshot writes whose subtrees load together.
 * @param openings - Working terminal data, added as same-type hosts open.
 * @returns The operation-local source channels and their type-directed fill policy.
 */
export function initialSources(
  template: CompiledTemplate,
  entries: readonly Write[],
  openings?: ReadonlyMap<number, OpeningSource>,
) {
  const data = workingOutput(template, undefined);
  for (const { path, value } of entries)
    if (value !== undefined) data.write(path, value);
  const defaults = workingOutput(template, undefined);
  const defaultPaths = new Set<string>();
  /** Whether a path is being loaded in this operation. */
  const coversLoad = (path: string) =>
    entries.some((entry) => atOrBelow(entry.path, path));
  /** Potential protection dependencies include an opening's descendants. */
  const covers = (path: string) =>
    coversLoad(path) ||
    Array.from(openings?.values() ?? []).some(
      (entry) => entry.path !== path && atOrBelow(entry.path, path),
    );
  /** Whether a type selector can change the protection at this path. */
  const hasValue = (path: string) =>
    covers(path) &&
    (data.read(path) !== undefined ||
      defaults.read(path) !== undefined ||
      Array.from(openings?.values() ?? []).some(
        (entry) => entry.source !== undefined && atOrBelow(entry.path, path),
      ));
  return { covers, hasValue, read: data.read, forReadings, clearDefaults };

  /**
   * Discard protection supplied by defaults before a whole terminal replacement.
   * @param path - Opening host receiving the replacement.
   */
  function clearDefaults(path: string): void {
    if (defaults.read(path) === undefined) return;
    defaults.write(path, undefined);
    for (const owner of defaultPaths)
      if (atOrBelow(path, owner)) defaultPaths.delete(owner);
  }

  /**
   * Judge every protected portion against the kinds in this Solve or reaction.
   * @param readings - Selected field readings at the point of the fill.
   * @returns A fill policy bound to those readings.
   */
  function forReadings(readings: ReadonlyMap<string, Reading>) {
    const active = Array.from(openings?.values() ?? []).filter((entry) => {
      const host = readings.get(entry.path);
      return (
        host?.strategy === 'branch' &&
        host.instance === entry.instance &&
        !coversLoad(entry.path)
      );
    });
    const scoped = active.length
      ? workingOutput(template, data.read(''))
      : data;
    for (const entry of active) {
      const host = readings.get(entry.path);
      const value = host && readInput(entry.source, host.accepts);
      if (isRecord(value) || Array.isArray(value))
        scoped.write(entry.path, value);
    }
    /** Only the children of a surviving host receive initialization effects. */
    const covers = (path: string) =>
      coversLoad(path) ||
      active.some(
        (entry) => entry.path !== path && atOrBelow(entry.path, path),
      );
    /** An accepted host container still determines its supplied membership. */
    const supplies = (path: string) =>
      coversLoad(path) || active.some((entry) => atOrBelow(entry.path, path));
    const applicableDefaults = openings?.size
      ? workingOutput(template, undefined)
      : defaults;
    if (applicableDefaults !== defaults)
      for (const path of defaultPaths)
        if (covers(path)) applicableDefaults.write(path, defaults.read(path));
    /** A selected terminal has a single protected place. */
    const terminal = {
      isTerminal: (path: string) => readings.get(path)?.strategy === 'terminal',
    };
    /** Check the source before omission or container composition. */
    const acceptsHeld = (path: string, value: Value) =>
      acceptsSource(value, readings.get(path)?.accepts);
    /** Read loaded and defaulted portions through accepted container ancestors. */
    const readData = (path: string) =>
      readInitialPortion(scoped.read, path, supplies, acceptsHeld);
    const readDefault = (path: string) =>
      readInitialPortion(applicableDefaults.read, path, supplies, acceptsHeld);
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
      supplies(path) &&
      (acceptsHeld(path, readData(path)) ||
        (acceptsHeld(path, readDefault(path)) &&
          Array.from(defaultPaths).some((owner) => atOrBelow(owner, path))));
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
      covers,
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
        defaultPaths.add(path);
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
          !supplies(path) &&
          !entries.some((entry) => atOrBelow(path, entry.path)) &&
          !active.some((entry) => atOrBelow(path, entry.path))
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
