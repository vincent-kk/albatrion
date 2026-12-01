import type { InputScreenMember } from '../../types/inputScreen';

/** Temporary member observations indexed by the publication that owns the chain. */
export const inputScreenMembers = new WeakMap<object, InputScreenMember[]>();
