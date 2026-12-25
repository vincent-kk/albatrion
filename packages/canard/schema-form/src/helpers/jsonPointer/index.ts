export { escapeSegment } from '@winglet/json/pointer-escape';

export { JSONPointer } from './constants/JSONPointer';
export { PointerOperator } from './constants/PointerOperator';
export type { PointerSegment } from './constants/PointerOperator';

export { stripFragment } from './utils/stripFragment';
export { parsePointer } from './utils/parsePointer';
export { parsePointerSegments } from './utils/parsePointerSegments';
export { isAbsolutePointer } from './utils/isAbsolutePointer';
export { parseStandardPointer } from './utils/parseStandardPointer';
export { toStandardSchemaPointer } from './utils/toStandardSchemaPointer';
export { formatSegment } from './utils/formatSegment';
export { isReservedPercentName } from './utils/isReservedPercentName';
export { appendSegment } from './utils/appendSegment';
export { appendFormattedSegment } from './utils/appendFormattedSegment';
export { joinPointer } from './utils/joinPointer';
export { joinPointerWithPrefixOf } from './utils/joinPointerWithPrefixOf';
export { isDescendantPath } from './utils/isDescendantPath';
export { resolvePointer } from './utils/resolvePointer';
export { resolveWriteSegments } from './utils/resolveWriteSegments';
export { readPointerSegment } from './utils/readPointerSegment';
export { readFormattedPointerSegment } from './utils/readFormattedPointerSegment';
export { readParentPointerEnd } from './utils/readParentPointerEnd';
export { rebasePointer } from './utils/rebasePointer';
export { hasPointerOperator } from './utils/hasPointerOperator';
export { bindPointerTemplate } from './utils/bindPointerTemplate';
