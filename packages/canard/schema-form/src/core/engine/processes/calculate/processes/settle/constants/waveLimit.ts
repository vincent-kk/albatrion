/** Waves every input may take after its own. One that goes on without reaching anything new is discarded whole. */
export const WAVE_LIMIT = 1024;

/** Waves after which the journal of a long settlement is shortened. An ordinary input settles in fewer. */
export const COMPACTION_INTERVAL = 256;
