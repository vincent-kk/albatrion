/** Eligible producer branches the authored replay corpus does not execute. */
export const unreachedModelValueProducerAnchors: Readonly<Record<string, string>> = {
  'core/engine/behaviors/objectBehavior/branch/utils/assembleObjectValue.ts:0':
    'Solve uses the assembler without a previous object; the behavior-level same-key patch is outside these reads.',
  'core/engine/behaviors/arrayBehavior/utils/projection/omitTrailingEmptyArray.ts:1':
    'The observed trim calls do not reuse an identical input array with an unchanged empty suffix.',
  'core/engine/settle/operation/utils/writes/mergeStepValue.ts:1':
    'The authored merge cases reach a branch or replace a non-record patch; none merges into a terminal record.',
  'core/engine/settle/operation/utils/writes/mergeStepValue/mergeDataValue.ts:0':
    'No data-only extra receives a non-record merge patch; the supplemental raw extra patch is a record.',
  'core/engine/settle/operation/utils/writes/mergeStepValue/mergeDataValue.ts:2':
    'The raw-extra merge has the same working and retained base; it does not reach the diverging-base copy.',
  'core/engine/settle/publish/utils/record/freezeValueCopy.ts:2':
    'The inactive publication cases reach the array and non-record arms without a plain record to freeze.',
  'core/engine/settle/publish/utils/record/publishRecordReadings.ts:0':
    'The settled or diagnostic views publish a root record without the fallback inactive-root value assignment.',
  'core/engine/settle/publish/utils/record/publishRecordReadings.ts:1':
    'The same fallback inactive-root path would reconcile the root output separately.',
};
