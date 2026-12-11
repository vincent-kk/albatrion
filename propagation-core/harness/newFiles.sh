#!/bin/zsh
# The files this payment adds: the graph compile from FormInput, the engine module, the publisher, the entries.
P=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/settle
print -l $P/propagation/graph/utils/compileFormInput.ts $P/propagation/graph/utils/compileFormInput/utils/*.ts \
  $P/propagation/engine/**/*.ts $P/propagation/types/{compiledForm,engineState,fieldKinds,operationScope,unsupportedForm}.ts \
  $P/propagation/utils/values/copyLoadData.ts $P/propagation/constants/loopBudget.ts $P/blueprintInput/utils/readEntry.ts \
  $P/publish/index.ts $P/publish/types/recordBinding.ts $P/publish/utils/outcome/**/*.ts \
  $P/entries/index.ts $P/entries/types/*.ts $P/entries/utils/state/*.ts $P/entries/utils/inputs/{isAutomaticOff,settleFieldNode*}.ts
print -l $P/blueprintInput/types/buildScope.ts $P/blueprintInput/utils/describeBlueprint/{indexGroupMembers,describeMemberContributions,describeLayout}.ts \
  $P/publish/types/refreshMember.ts $P/publish/utils/delivery/{compareDeliveryEmissions,refreshMembers}.ts $P/publish/utils/delivery/utils/*.ts \
  $P/publish/utils/binding/isEngineBinding.ts $P/propagation/operation/utils/createForm.ts
