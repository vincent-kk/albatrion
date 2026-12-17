/** Options for copying acyclic values while removing undefined record properties. */
export interface RemoveUndefinedOptions {
  /** Compact undefined elements, preserve array positions, or keep arrays by reference. */
  arrays?: 'compact' | 'preserve' | 'retain';
  /** Preserve null prototypes or normalize copied records to ordinary objects. */
  objectPrototype?: 'preserve' | 'ordinary';
}
