import type { FieldSource } from '../../types/sourceState';

/**
 * Identify the aligned place where candidate lifetimes can exchange selection.
 * @param source - One occurrence within its owning lifetime.
 * @returns Address and parent lifetime, distinguishing two successive owners.
 */
export function sourceCandidateKey(source: FieldSource): string {
  return JSON.stringify([source.parent, source.slot]);
}
