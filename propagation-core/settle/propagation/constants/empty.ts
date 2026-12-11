import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';

/** The shared frozen empty list, read where no array is supplied; `never` items, so it stands for a list of any item type. */
export const EMPTY_LIST: readonly never[] = EMPTY_ARRAY;

/** The shared frozen empty record, read where no object is supplied. */
export const EMPTY: Readonly<Record<string, unknown>> = EMPTY_OBJECT;
