import type { CompoundValuePages } from '../CompoundValuePages';
import { observeCompoundValue } from '../observeCompoundValue';
import { buildCompoundValuePages } from './buildCompoundValuePages';
import { sameCompoundValuePages } from './sameCompoundValuePages';

/** Observed references own their pages without making old references reachable. */
const versionByReference = new WeakMap<object, CompoundValuePages>();
/** A reconstructed source's identity can witness more than one runtime reference. */
const versionBySource = new WeakMap<object, CompoundValuePages>();

/**
 * Reopen an immutable supplier or reconcile a newly observed reference once.
 * @param value - Owned projection or source reconstruction
 * @param prior - Relevant content pages from the earlier observation
 * @returns Plain compound evidence, absent for opaque values.
 */
export function readCompoundValuePages(value: object, prior?: CompoundValuePages): CompoundValuePages | undefined {
  const source = observeCompoundValue.get(value);
  const known = versionByReference.get(value) ?? (source && versionBySource.get(source));
  if (known && (!prior || sameCompoundValuePages(prior, known))) return known;
  const pages = buildCompoundValuePages(value, prior);
  if (pages) versionByReference.set(value, pages);
  if (source && pages) versionBySource.set(source, pages);
  return pages;
}
