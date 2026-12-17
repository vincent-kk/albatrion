import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { keptSource } from '../keptSource';
import type { Result, Slot } from '../types';
import { decodeToken } from '../decodeToken';

/** The commit and observation channels at one scene boundary. */
interface SceneSnapshot {
  /** Latest operation result, used for state and status. */
  result: Result;
  /** IDs captured at mount. */
  held: Map<string, number | undefined>;
  /** Values explicitly logged by authored callbacks. */
  log: unknown[];
  /** Accumulated error descriptions. */
  thrown: string[];
  /** Accumulated declaration failures and warnings from completed edges. */
  reports: string[];
  /** Latest reported budget error, even after a subsequent success. */
  lastError: Result['error'];
  /** Values supplied to fixture updaters so far. */
  updaterInputs: unknown[];
  /** Limit readings to channels available in a fresh-load run. */
  fresh?: boolean;
}

/** Targets that receive the current observation. */
interface SceneReadings {
  /** Supported reading values, keyed by full observation labels. */
  readings: Record<string, unknown>;
  /** Labels that lack reference channels. */
  unanswered: string[];
}

/** Fixture observation kinds that do not require a history. */
const FRESH_PROBES = ['value', 'output', 'types', 'source', 'inactive', 'find'];

/**
 * Capture scene readings from one committed boundary.
 * @param probes - Authored observation tokens.
 * @param prefix - Note prefix, or empty for final readings.
 * @param snapshot - Result and history at this boundary.
 * @param target - Records to extend with these readings.
 */
export function observeScene(
  probes: readonly string[],
  prefix: string,
  snapshot: SceneSnapshot,
  target: SceneReadings,
): void {
  const {
    result,
    held,
    log,
    thrown,
    lastError,
    updaterInputs,
    reports,
    fresh,
  } = snapshot;
  const { readings, unanswered } = target;
  for (const token of probes) {
    const space = token.indexOf(' ');
    const kind = space < 0 ? token : token.slice(0, space);
    const argument = space < 0 ? '' : token.slice(space + 1);
    if (fresh && !FRESH_PROBES.includes(kind) && !kind.startsWith('schema.'))
      continue;
    const key = prefix + token;
    const field = result.readings.get(argument);
    const node = field?.isLive ? field : undefined;
    switch (kind) {
      case 'value':
        readings[key] = node ? node.value : ABSENT;
        break;
      case 'output':
        readings[key] = node ? node.output : ABSENT;
        break;
      case 'source':
        readings[key] = node ? node.keptSource : ABSENT;
        break;
      case 'types':
        readings[key] = node ? node.types : ABSENT;
        break;
      case 'find':
        readings[key] = node !== undefined;
        break;
      case 'inactive': {
        const slot =
          field && sourceAt(result.state.sources, argument, field.instance);
        const source =
          slot && field && !field.isLive ? keptSource(slot, true) : undefined;
        readings[key] = source !== undefined ? [source] : [];
        break;
      }
      case 'log':
        readings[key] = structuredClone(log);
        break;
      case 'updater':
        readings[key] = structuredClone(updaterInputs);
        break;
      case 'thrown':
        readings[key] = [...thrown];
        break;
      case 'reports':
        readings[key] = [...reports];
        break;
      case 'status':
        readings[key] =
          result.error || result.failures?.length ? 'degraded' : 'stable';
        break;
      case 'budget':
        readings[key] = result.error?.kind;
        break;
      case 'names':
        readings[key] =
          lastError?.members.some(({ path }) => path === argument) ?? false;
        break;
      case 'detached': {
        const instance = held.get(argument);
        readings[key] =
          instance === undefined
            ? ABSENT
            : ![...result.readings.values()].some(
                (reading) => reading.isLive && reading.instance === instance,
              );
        break;
      }
      default:
        unanswered.push(key);
    }
  }
}

/**
 * Find a source slot using the fixture's absolute JSON Pointer.
 * @param root - Committed source tree.
 * @param path - Pointer with escaped property names.
 * @param instance - Selected lifetime if two kinds declare the same address.
 * @returns Storage slot when present.
 */
function sourceAt(
  root: Slot,
  path: string,
  instance: number,
): Slot | undefined {
  const tokens = path === '' ? [] : path.slice(1).split('/');
  let candidates = [root];
  for (const token of tokens) {
    const key = decodeToken(token);
    candidates = candidates
      .flatMap((slot) => [slot.children.get(key), slot.itemChildren?.get(key)])
      .filter((slot) => slot !== undefined);
  }
  return candidates.find((slot) => slot.instance === instance);
}
