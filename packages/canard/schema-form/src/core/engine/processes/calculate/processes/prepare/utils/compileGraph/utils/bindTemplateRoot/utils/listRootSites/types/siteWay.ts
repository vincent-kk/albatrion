import type { RootWay } from '../../../../../../../types/templatePlace';

/** One way to the root of a template, with what keeps its ways together: the declaration it leads to, as a rule. */
export interface SiteWay<Owner extends object> {
  readonly site: Owner;
  readonly way: RootWay;
}
