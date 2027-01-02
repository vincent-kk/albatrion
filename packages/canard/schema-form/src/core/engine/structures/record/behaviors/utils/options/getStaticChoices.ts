import { isPlainObject } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../blueprint';
import type { StaticChoices } from '../../../../../foundations/types/staticChoices';
import { staticChoices } from '../../../../../foundations/utils/cache/valueMemos';

export type { StaticChoices } from '../../../../../foundations/types/staticChoices';

/** Optionless schemas link to this producer-frozen default selection. */
const DEFAULT_CHOICES: StaticChoices = Object.freeze({
  trim: false,
});

/** Read the trim option once for the lifetime of a merged effective schema. */
export const getStaticChoices = (effective: EffectiveSchema): StaticChoices => {
  const cached = staticChoices.get(effective);
  if (cached) return cached;
  const schema = effective.schema;
  const options =
    typeof schema === 'object' && schema !== null ? schema.options : undefined;
  if (!isPlainObject<Partial<StaticChoices>>(options)) {
    staticChoices.set(effective, DEFAULT_CHOICES);
    return DEFAULT_CHOICES;
  }
  const choices: StaticChoices = Object.freeze({
    trim: options.trim ?? false,
  });
  staticChoices.set(effective, choices);
  return choices;
};
