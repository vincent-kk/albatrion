import type { Fn } from '@aileron/declare';

import type { FieldNodeDelivery } from '../../../structures/record';

/** Event delivered to a node subscriber with merged bits and per-bit data. */
export type FieldNodeEvent = FieldNodeDelivery;

/** Subscriber retained by the root runtime until its cleanup runs. */
export type FieldNodeListener = Fn<[event: FieldNodeEvent]>;
