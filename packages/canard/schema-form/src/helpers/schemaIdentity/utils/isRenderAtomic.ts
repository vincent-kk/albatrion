import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  REACT_ELEMENT_TYPE_KEY,
  REACT_REF_CURRENT_KEY,
} from '../constants/reactAtomKeys';

/** Treat React elements, component descriptors, and refs as indivisible schema hints. */
export const isRenderAtomic = (value: unknown): boolean =>
  !!value &&
  typeof value === 'object' &&
  (hasOwnProperty(value, REACT_ELEMENT_TYPE_KEY) ||
    hasOwnProperty(value, REACT_REF_CURRENT_KEY));
