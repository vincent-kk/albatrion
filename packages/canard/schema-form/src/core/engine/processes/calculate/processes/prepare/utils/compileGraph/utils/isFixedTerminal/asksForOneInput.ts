import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';

/** Tell whether a declaration of an edge asks for one input (`options.terminal`), with or without a condition. */
export const asksForOneInput = ({ contributions }: EdgeInput): boolean =>
  contributions.some(({ strategy }) => strategy === NODE_STRATEGY_TERMINAL);
