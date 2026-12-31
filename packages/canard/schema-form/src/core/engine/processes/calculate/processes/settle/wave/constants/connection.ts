/**
 * How what a rule gives a container relates to what stood there, which decides what its hidden fields keep. An object in the
 * place of an object is `CONNECTED` with it. It is `CUT` where the object around it is, where none stood or where an earlier
 * write of the wave had ended it. A list given anew takes everything below it along (`CUT_BY_LIST`), protected rows too.
 */
export const CONNECTED = 0;
/** What stood there has no part in the container. */
export const CUT = 1;
/** Neither has any protected row below. */
export const CUT_BY_LIST = 2;
/** How a given container relates to what stood there. */
export type Connection = typeof CONNECTED | typeof CUT | typeof CUT_BY_LIST;
