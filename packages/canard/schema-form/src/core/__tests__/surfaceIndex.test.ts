import { describe, expect, it } from 'vitest';

import * as surface from '@/schema-form/core/surface';

describe('FieldNode PR-2 surface', () => {
  it('TEST-069 FieldNode index names the binding-only context channel', () => {
    expect(Object.keys(surface).sort()).toEqual([
      'FieldNodeEventType',
      'FieldNodeRequestType',
      'SetValueOption',
      'adoptFieldNodeTree',
      'applyFieldNodeFormErrors',
      'batchFieldNodeLoad',
      'buildFieldNodeTree',
      'fieldNodeFactory',
      'finishFieldNodeInput',
      'interpretFieldNodeDraft',
      'isArrayNode',
      'isBooleanNode',
      'isBranchNode',
      'isFieldNode',
      'isFieldNodeDetached',
      'isNumberNode',
      'isObjectNode',
      'isStringNode',
      'isTerminalNode',
      'isUnionNode',
      'isVirtualNode',
      'mountFieldNode',
      'observeFieldNodeReports',
      'readFieldNodeInteractionEpoch',
      'readFieldNodeRevealBaseline',
      'readFieldNodeRevealPolicy',
      'readFieldNodeRevealVersion',
      'readFieldNodeValidationEpoch',
      'relayFieldNodeInput',
      'reloadFieldNodeForm',
      'setContext',
      'startFieldNodeLoadValidation',
      'subscribeFieldNodeRevealReleased',
      'updateFieldNodeSettings',
      'writeFieldNodeInput',
    ]);
    expect(Object.keys(surface.SetValueOption)).toEqual([
      'Overwrite',
      'Merge',
      'DisableAutomaticWrites',
      'EnableAutomaticWrites',
    ]);
  });
});
