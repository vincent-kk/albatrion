/** Most waves one input may take after its own; an input that still changes something then is discarded whole. */
export const WAVE_LIMIT = 1024;

/** Waves after which the journal of a long settlement is shortened. An ordinary input settles in fewer. */
export const COMPACTION_INTERVAL = 256;
