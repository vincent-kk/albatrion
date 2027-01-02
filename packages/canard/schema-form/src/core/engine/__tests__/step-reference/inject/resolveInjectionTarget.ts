import { isArray } from '@winglet/common-utils/filter';

import { append } from '../append';
import { arrayItemTemplate } from '../arrayItemTemplate';
import { decodeToken } from '../decodeToken';
import { isArrayTemplate } from '../isArrayTemplate';
import { isRecord } from '../isRecord';
import { selectedContainer } from '../selectedContainer';
import type { Reading, Template } from '../types';

/**
 * Resolve each injection segment through its working container route.
 * @param root - Compiled structure at the root address.
 * @param path - Canonical path obtained from an authored injection address.
 * @param readings - Complete solution from which this reaction layer reads.
 * @returns The reached declaration, or absence when this route has no target.
 */
export function resolveInjectionTarget(
  root: Template,
  path: string,
  readings: ReadonlyMap<string, Reading>,
): Template | undefined {
  if (path === '') return root;
  let template: Template | undefined = root;
  let owner = '';
  for (const token of path.slice(1).split('/')) {
    if (!template) return undefined;
    const key = decodeToken(token);
    const reading = readings.get(owner);
    const kind = readRoute(template, reading);
    if (kind === 'array') {
      const index = Number(key);
      if (!/^(0|[1-9][0-9]*)$/.test(key) || index >= 2 ** 32 - 1)
        return undefined;
      template = arrayItemTemplate(template, index);
    } else if (kind === 'object') template = template.properties.get(key);
    else return undefined;
    owner = append(owner, key);
  }
  return template;
}

/**
 * Choose the container through which a reaction address is interpreted.
 * @param template - Authored routes at the current step.
 * @param reading - Published and retained values at that address.
 * @returns A route if the field supplies one.
 */
function readRoute(
  template: Template,
  reading: Reading | undefined,
): 'object' | 'array' | undefined {
  if (isArray(reading?.output)) return 'array';
  if (isRecord(reading?.output)) return 'object';
  const selected = selectedContainer(
    reading?.isLive ? reading.types : undefined,
  );
  if (selected) return selected;
  if (isArray(reading?.keptSource)) return 'array';
  if (isRecord(reading?.keptSource) || template.properties.size)
    return 'object';
  return isArrayTemplate(template) ? 'array' : undefined;
}
