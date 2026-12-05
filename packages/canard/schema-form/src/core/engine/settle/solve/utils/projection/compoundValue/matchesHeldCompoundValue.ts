import type { HeldCompoundValueProof } from './HeldCompoundValueProof';
import { readCompoundValuePages } from './utils/readCompoundValuePages';
import { sameCompoundValuePages } from './utils/sameCompoundValuePages';

/**
 * Verify a held compound value against the completed register that supplied it.
 * @param value - Reference available at the canonical content boundary
 * @param proof - Content pages or opaque reference issued by the completed register
 * @returns Whether the value is covered by the proof.
 */
export function matchesHeldCompoundValue(value: object, proof: HeldCompoundValueProof): boolean {
  if (proof.kind === 'opaque') return value === proof.reference;
  const pages = readCompoundValuePages(value, proof.pages);
  return pages !== undefined && sameCompoundValuePages(pages, proof.pages);
}
