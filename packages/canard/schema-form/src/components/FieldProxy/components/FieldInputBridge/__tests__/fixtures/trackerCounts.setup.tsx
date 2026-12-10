import { FieldNodeEventType } from '@/schema-form/core';
import { REACTIVE_RERENDERING_EVENTS } from '../../type';

/** Runtime snapshot mask for the input's props, child list and applied Refresh. */
export const INPUT_TRACKING_EVENTS =
  REACTIVE_RERENDERING_EVENTS |
  FieldNodeEventType.UpdateChildren |
  FieldNodeEventType.RequestRefresh;
