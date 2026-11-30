import { hasOwnProperty } from '@winglet/common-utils/lib';

import { atOrBelow } from './atOrBelow';
import type { CompiledTemplate } from './compileSchema/compiledTemplate';
import { fillMissing } from './fillMissing';
import { isRecord } from './isRecord';
import { loadDefaultEntries } from './loadDefaultEntries';
import { templateAtPath } from './templateAtPath';
import type { Value, Write } from './types';
import { workingOutput } from './workingOutput';
import { decodeToken } from './decodeToken';

/**
 * Track initialization ownership separately from values written by reacting rules.
 * @param template - Structure for looking up loaded and defaulted entries.
 * @param entries - Snapshot writes whose subtrees load together.
 * @returns The operation-local fill policy.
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
  /** Read the union of protected source channels at a canonical path. */
  const read = (path: string) =>
    fillMissing(data.read(path), defaults.read(path), terminal, path);
  /** Report whether this path itself received a value. */
  const owns = (path: string) =>
    covers(path) &&
    (data.read(path) !== undefined ||
      (defaults.read(path) !== undefined &&
        defaultPaths.some((owner) => atOrBelow(owner, path))));
  /** Read the data container when present, otherwise the container installed by defaults. */
  const installed = (path: string) => {
    const input = data.read(path);
    return input === undefined ? defaults.read(path) : input;
  };
  /** The first installed list length and any fixed prefix remain available. */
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
  const shape = { limit, allowsKey, ...terminal };
  /** Protect supplied entries and their initialized container shape. */
  const combine = (path: string, proposed: Value) =>
    fillMissing(read(path), proposed, shape, path);
  return {
    covers,
    read,
    owns,
    combine,
    /** Keep only parts of a schema default that still have no initial source. */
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
    /** Protect the entries actually supplied by a schema default. */
    recordDefault(path: string, supplied: Value) {
      if (supplied === undefined) return;
      defaultPaths.push(path);
      defaults.write(
        path,
        fillMissing(defaults.read(path), supplied, terminal, path),
      );
    },
    /** Prepare a replacement payload, with undefined indicating a blocked write. */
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
