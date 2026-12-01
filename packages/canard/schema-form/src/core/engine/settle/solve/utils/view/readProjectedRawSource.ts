import { isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Collect the raw stored children attached to an installed object envelope.
 * @param field - Current projection of the default's recipient
 * @returns Source with its stored children, before value interpretation
 */
export const readProjectedRawSource = (field: ProjectedField): ModelValue => {
  if (!isPlainObject<Record<string, ModelValue>>(field.held)) return field.held;
  if (!field.hasChildLayout) return field.held;
  const entries = Object.entries(field.held);
  for (const child of field.children) {
    const token = child.source.path.at(-1);
    if (typeof token !== 'string' || child.template.kind === 'virtual')
      continue;
    const value = readProjectedRawSource(child);
    if (value !== undefined) entries.push([token, value]);
  }
  return Object.fromEntries(entries);
};
