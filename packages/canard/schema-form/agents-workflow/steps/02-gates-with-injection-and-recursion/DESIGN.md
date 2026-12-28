# 02의 설계: 조건과 주입, 공유 참조, 재귀를 한 번에 컴파일합니다

주소마다 선언으로 계산 방법을 정합니다. 무관한 조건을 더해도 값·수명·진단·주입 순서가 같아야 합니다. 고정 선언과 선택 선언을 구분해 단순한 쓰기에 선택 비용을 더하지 않습니다.

기준은 `models/Wave/StepWave/Engine.lean`과 그 파일에서 불러오는 정의입니다. 모델이 다루지 않는 동작은 `agents-workflow/behavior/DECISIONS.md`의 결정에 따릅니다. 경로는 `packages/canard/schema-form` 기준입니다. `src/core/engine/processes/calculate` 아래에서 컴파일은 `processes/prepare/utils/compileGraph/utils`, 정착은 `processes/settle`, 읽기는 `structures/state/utils`에서 찾습니다. 별도 표기가 없으면 함수명으로 파일을 찾습니다.

## 범위와 순서

`compileGraph`는 일반 컴파일 실패 뒤 `readAdmissionFeatures`를 봅니다. 조건에 주입이 겹치면 `controls.inject`, 다음으로 재귀가 겹치면 `ref`를 반환하고 나머지 조건 폼은 조건 경로로 보냅니다. 조건이 없으면 `controls.inject`·`array`·`union`·`virtualGroup` 거부에 주입 경로를, 남은 `ref`에 참조 경로를 시도합니다. 조건 경로는 자체 결과를 반환합니다. 나머지는 주입 경로의 `options.terminal` 외에는 재시도가 실패하면 최초 거부를 반환합니다.

**03까지 세 예외를 유지합니다.** 객체·배열 겸용 필드와 가상 그룹은 조건이 없고 주입이나 `$ref`가 있는 폼에서만, 컨테이너의 계산식은 조건이 없고 재귀가 있는 폼에서만 열립니다. 조건이 있는 폼에서는 열지 않습니다. 4번이 조건 없는 `$ref` 폼을 더 열면(예: 컨테이너의 기본값이 있는 폼) 그 안의 겸용 필드와 가상 그룹도 함께 열립니다. 그런 폼도 모델과 비교하고, 틀리면 그 조합을 `array`나 `virtualGroup`으로 거부하여 03에 넘깁니다. 조건을 추가해 새로 열릴 조합은 `array`, `virtualGroup`, `derivedContainer` 등 해당 이유로 거부합니다. `union`, `options.terminal`과 `SelectionPlan.twins`의 종류 선택 개편도 03에 남깁니다.

**세 예외를 여는 조건은 이름 있는 물음 하나로 모읍니다.** 지금은 어느 재시도가 성공하는지로 정해집니다. 참조 경로도 `fixedInjections`를 켜고 처리기 부착 검사를 면제하므로, 주입 없이 숫자 필드를 공유 `$ref`로 쓰기만 해도 형제인 겸용 필드와 가상 그룹이 열립니다. 4번에서 유한 참조를 일반 경로로 열면 참조 경로로 다시 시도하지 않으므로 이 두 폼이 말없이 닫힙니다. 그래서 4번에서 위의 세 조건을 폼에서 한 번 읽는 함수로 적고, 겸용 필드·가상 그룹·컨테이너 계산식의 허용은 그 답만 보게 합니다. 마지막 단계까지 남는 폼 전체의 표시는 이것뿐이며 03이 지웁니다.

## 1. 판정할 폼과 기준값을 먼저 마련합니다

`boot`와 `attempt`가 정착한 결과만 게시합니다. 결정의 ‘첫 조건을 판정할 때의 읽기’대로 `readLoadingFacts`는 자기 조건만 있는 선언도 포함합니다. 직접 선언, 조건 없는 조각과 조건 없는 참조 대상은 처음부터 타입과 출력 설정을 적용합니다. 조건부 조각에만 있는 타입은 선택 전까지 적용하지 않습니다. `followInput`의 새 행과 옮긴 행을 포함해 첫 읽기 차이도 모두 판정합니다.

- **폼은 두 표에 있습니다.** `answers.jsonl`의 묶음 `givenObjects`(처리기나 계산식이 객체를 통째로 주는 폼이며, 조건은 있을 수도 없을 수도 있습니다)와 `gatedRecursions`(조건이 있는 재귀)가 200개씩이고, 나머지 시드는 6번과 7번에서 `node tools/model-scenes/answers.mjs givenObjects 2000 2 <저장소 밖의 파일>`처럼 답을 받아 모두 비교합니다. `boundary-answers.jsonl`에는 출처 `give-list`(배열을 통째로 주는 폼 100개), `undeclared-name`(14개), `lifted-refusals`(원인마다 작은 폼), `recursive-positions`(재귀를 지나 배열의 자리를 읽는 폼), `review-judge`(1번의 검토가 겨눈 58개)가 있습니다. `review-judge`에는 재귀 안팎의 두 처리기가 같은 이름에 쓰는 폼, 배열 재귀가 두 층까지 되풀이되는 조각, `default`·`enum`·`const`라는 이름의 필드가 있습니다. `if`로 바꾸는 폼은 `if-reading/review-judge/`에 있습니다. 아직 거부하는 폼은 두 시험의 `REFUSED`에 이유별 수로 적혀 있으며, 여는 조각에서 줄입니다.
- **작은 모양은 생성기가 정한 축을 빠짐없이 조합합니다.** 출처 `gated-shapes`의 [생성기](../../../tools/model-scenes/boundary-generators/gated-shapes.mjs)가 조건이 주입이나 재귀와 만나는 작은 폼을 만듭니다. 조건을 적는 자리, 속성과 배열, 읽는 키가 안이나 밖에 있는지와 선언되었는지, 처리기의 자리와 쓰는 것, 선언 순서, 첫 입력이 불러오기인지 쓰기인지를 조합합니다. 재귀 안의 처리기는 둘째 층에서도 값을 씁니다. `pair`에서는 둘째 층의 처리기와 루트의 처리기가 같은 필드에 쓰며, 모델의 답에서는 한 입력에 함께 쓰면 나중에 선언한 쪽이 이깁니다. 784개는 표에 있습니다. 조건이 선언된 키를 읽는 주입과 재귀 안의 나머지 처리기 1,456개는 인수 `rest`로 출력되며 6번과 7번에서 저장소 밖에 답을 받아 비교합니다. 그중 이름이 `both/<조건>/property/outside/<키>/next/key`인 16개는 처리기가 켠 재귀가 끝나지 않아 구조 한도를 넘으므로 모델의 답이 없습니다. 재귀 안에서 조건이 있는 필드에 붙은 처리기와 객체나 배열을 통째로 주는 처리기는 생성기에 없고, 앞의 것은 `review-judge`에만 있습니다.
- `injects`는 객체나 배열을 통째로 주지 않습니다. 객체는 `givenObjects`가, 배열은 `give-list`가 맡습니다. `injects`를 바꾸면 200개를 모두 다시 뽑아야 하기 때문입니다.
- `node tools/model-scenes/answers.mjs --file <폼.jsonl> <정답.jsonl>`로 경계 폼의 답을 얻습니다. `node tools/model-scenes/answers.mjs injects 3000 1 <정답.jsonl>`처럼 관련 묶음마다 3,000개를 비교합니다. `Answers.lean`의 식·입력 거절과 생성 결과의 `steps` 누락을 기록합니다. `if`는 같은 뜻의 `active`로 답을 얻은 뒤 `if-reading/`과 `writeConditionsAsIf`로 변환할 수 있는 경우만 비교합니다.
- `src/core/engine/__tests__/fixtures`의 `readModelAnswers(file)`과 `judgeModelAnswer`로 매 입력의 살아 있는 주소, 자기 값, 전체 출력과 실패 뒤 상태를 대조합니다. `modelAnswers.workload.test.ts`와 `boundaryAnswers.workload.test.ts`의 `REFUSED`, `DEFERRED`를 나눠 기록합니다. `modelScenes.test.ts`에서는 요청 순서와 한도 뒤 보존값도 확인합니다.
- `node --import tsx tools/benchmarks/call-counts/counts.mts leaf-write 64,256,1024 <결과.json>`으로 변경 전 호출 수를 남깁니다. 조건과 주입이 없는 폼의 객체 병합, 행 추가·제거, 로드와 재설정도 같은 입력으로 비교합니다. 계측 대상이 사라지면 검사를 실패시킵니다.

거부와 표시는 유지합니다. 최초 차이와 호출 수가 재현되고 규칙을 깨면 검사가 실패해야 합니다.

## 2. 입력 기록의 경계와 끝난 행의 검사를 먼저 고칩니다

결정의 ‘한도를 넘긴 입력’대로 실패하면 직전 정착 상태를 유지하고 최초 실패는 폼을 남기지 않습니다. 끝난 행의 대기 작업이 새 행을 바꾸면 안 됩니다.

입력 하나의 기록은 `InputRecord` 하나이며, 보고와 복구가 끝난 뒤 `closeInput`에서 모든 칸을 바꿉니다. `EngineState`의 `isSettling`, `childLayouts`와 저널은 기록이 아니지만 같은 함수가 비웁니다. 정착의 할 일은 반복자가 없는 목록(`WorkList`, `WorkMap`, `WorkHeap`)에 있어, 끝난 행인지 묻지 않고는 읽을 수 없습니다. 규칙과 이유는 [settle/DETAIL.md](../../../src/core/engine/processes/calculate/processes/settle/DETAIL.md#입력-하나의-기록)에 있고, 비용과 고르지 않은 방법은 [알고리즘](ALGORITHMS.md#고른-방법)에 있습니다. 뒤의 절이 지킬 것은 셋입니다.

- 6번과 7번이 더하는 칸은 `InputRecord`나 `SettlementWork`에 둡니다. 비우는 줄은 따로 더하지 않습니다. 다음 입력이 읽을 것이면 기록에 두지 않고, 실패했을 때 되돌리는 방법을 함께 정합니다.
- 더하는 목록은 `WorkList`로 둡니다. 이미 관측한 주입의 요청에는 끝난 행인지 묻지 않습니다. 끝난 행에서 새로 실행할 작업과 다릅니다.
- 재귀를 지나는 읽기는 스냅숏으로 읽다가도 독자 등록을 옮기고 저널에 적습니다(`readRecursiveConsumed`). 지금은 조건과 재귀를 함께 쓰는 폼을 거부하여 그런 읽기가 실행되지 않습니다. 7번에서 열 때, 버린 입력의 등록이 되돌아오는지 확인합니다.

확인은 `stoppedInputs`, `stoppedCalls`, `captureForm.ts`와 `rebuiltForms`로 합니다. 최초 입력, 실패 전후의 성공과 행 재사용을 봅니다.

## 3. 명시적인 조건 없이 조각을 쓰는 폼을 엽니다

`readContributionFeature.ts`의 `readDirectFeature`가 `overlay`, `fragment`, `declarationContext`, `admissionOnly`를, `compileChildren`과 `compileTemplates`가 `severalBindings`를 반환합니다. `compileField`는 `directGates`일 때만 `needsSelection`을 묻습니다. 그래서 같은 `allOf`가 무관한 `active: true` 하나에 따라 거부되거나 열립니다. `discriminator`로 이미 선택되는 폼도 있습니다.

결정의 ‘선언 순서’와 ‘조건 없는 anyOf와 oneOf’를 따릅니다. 제약은 함께 적용하고 설정은 뿌리부터 순위를 비교합니다. 조건·판별자가 없는 갈래는 검증 성공만으로 고르지 않고 주소의 모양이 하나일 때만 설정을 줍니다.

`needsSelection`, `compileSelectionField`와 `bindSelectionPlan`으로 다섯 거부의 원인을 없앱니다. 검사만 빼면 선언을 잃습니다. 재귀 거부는 7까지 유지합니다. `tags`와 조건 유무만 바꾼 폼에서 값과 갈래를 비교합니다. AJV 6·7·8 플러그인의 `customKeywordBranchSelection.test.tsx`에서 `createValidator`와 `bind`가 모두 통과해야 합니다.

## 4. 조건과 공유 참조를 함께 엽니다

`isReferenceEdge`가 `holder`만으로도 일반·조건 경로의 `readBindingFeature`와 `collectSelectionRows`에서 `ref`를 유발합니다. 참조 경로는 `hasUnsupportedReferenceRules`로 유한 참조의 컨테이너 기본값과 계산식을 막고 `resolveArgument`에서 `KEY`를 건너뜁니다.

유한 공유와 조상으로 돌아가는 참조를 구별합니다. `referenceFacets`는 `edge.holder`에서 정하고 선택 후보에도 유한 참조를 허용합니다. `hasUnsupportedReferenceRules`를 없애 기본값을 열고 계산식에는 `derivedContainer`를 남깁니다. `bindOuterRead`와 `bindKeyRead`로 바깥 읽기와 미선언 키를 연결해 유한 참조의 `ref`와 `dependency`를 없앱니다. 거부만 풀면 표의 폼 72개가 모두 맞고 4개가 `dependency`로 남습니다. 작은 폼은 [측정](records/inputs/lifted-refusals/report.md)의 `dependency`입니다.

`Form/Binding/RefOrder.lean`의 `selected`와 결정의 ‘$ref 옆의 형제 설정’에 따라 같은 단일 설정은 참조하는 자리가 이깁니다. 적용된 조각은 조각 순위로 경쟁하고 `required`는 누적하며 양쪽의 적용된 `active`는 모두 참이어야 합니다. 설정값 `undefined`는 생략이고 `derived: ''`는 계산식을 끕니다.

| 확인할 값 | 현재 경로와 완료 조건 |
| --- | --- |
| `omitEmpty`, `omitTrailingEmpty` | `bindFieldRules`가 `bindProjectionOptions`에 정렬 전 `draft.facets`를 줍니다. `readSelectedRules`처럼 `orderReferenceSettings` 순서를 적용합니다. 대상과 자리의 참·거짓 및 키 순서를 뒤집어도 사용하는 자리의 빈 값 생략과 끝자리 자르기를 따릅니다. |
| `derived` | `readControlFacets`가 빈 식을 값이 `undefined`인 키로 전달합니다. `bindValueRules`는 참인 값만 보고 두 식이면 `severalDerived`로 거부합니다. `readSelectedRules`처럼 키 존재를 구별해 대상 식의 유지·해제·교체를 확인합니다. |
| `watch` | `readFieldNodeWatchValues`는 유효 스키마를 읽습니다. `mergeSchemaContributions`가 부르는 `applyReferenceSettingHints`는 `controls`에서 노드의 `default`만 다시 정합니다. `watchValues`와 전달 경로가 사용하는 자리의 목록을 따르게 합니다. `bindWatchReads`는 여러 목록을 합치며 `bindContributions`도 모든 후보의 목록을 식에 더합니다. **목록도 단일 설정 하나이므로 식은 이긴 목록만 구독합니다**(결정의 ‘$ref 옆의 형제 설정’). 적용되지 않은 조각의 목록도 구독하지 않습니다. 화면의 목록과 식의 재실행을 따로 확인합니다. |

`output-setting-beside-a-reference`, `active-reference-and-use`, `rank-reference-use`, `rank-reference-fragment`와 속성·행이 대상을 공유하는 폼에서 전환과 이동을 확인합니다. `bindFieldRules`의 `severalFlagExpressions` 등 새 거부가 생기면 최초 원인과 이름을 보고합니다.

## 5. 파동과 커밋에서 컨테이너 값을 한 방법으로 만듭니다

결정의 ‘파동’과 ‘동등성과 읽기’대로 모든 규칙이 파동 시작 시점의 공개값을 읽습니다. 같은 수명의 동등한 값은 참조를 유지하고 이전에 건넨 값은 변하지 않습니다.

`publishOutput`은 대기한 컨테이너를 `buildOutput`으로 만들어 비교합니다. `readRootProjection`은 조상을 `patchProjection`으로 복사하거나 재조립합니다. `commit`은 `listRebuilds`로 자식을 모아 `rebuildOutputs`에서 `refreshTwin`·`patchTwin`으로 내부 사본을 고칩니다. `ALGORITHMS.md`대로 세 곳에서 이 사본과 변경 목록을 함께 씁니다. `builtAt`과 `childOccurrences`는 입력 안의 파동도 구별하고 실패 시 `discardInput`에서 복구합니다.

같은 주소의 여러 좌표 중 보이는 자식으로만 키를 놓고 행 위치는 `slot`에서 읽습니다. `observeHandlers`는 대기자와 가림을 확인할 변경이 모두 없으면 돌아갑니다. 끝자리 자르기가 읽기를 바꾸면 `markProjectionInterval`이 대기자를 찾습니다. 실행 판정에 값이 필요한 이때 루트 복사를 어디까지 늦출지는 미정입니다.

거부를 유지합니다. 연속 파동과 실패 후 재시도에서 참조, 키 순서, 미선언 키와 빈자리를 확인합니다. 넓은 객체의 자식 하나를 바꾸고 식의 전체 읽기와 처리기 실행 여부에 따른 조립과 복사를 셉니다. 05도 이 변경 목록을 씁니다.

## 6. 조건과 주입을 함께 엽니다

거부만 풀면 표와 생성한 폼 2,183개 가운데 149개가 틀립니다. 원인별 수와 작은 폼은 [측정](records/inputs/lifted-refusals/report.md)에 있습니다. 처리기가 객체나 배열을 통째로 줄 때가 111개로 가장 많고, 규칙 하나로 모두 고쳐지지 않습니다.

**처리기가 준 이름의 주인부터 정합니다.** `Form/Input/Calculation.lean`의 `cut`, `put`, `update`는 필드가 차지하지 않은 첫 부분부터 부모의 값 안에 쓰고 같은 이름으로 숨은 필드의 원본은 따로 보존합니다. 결정의 ‘새로 들어온 객체의 꺼진 필드’, ‘나타난 값의 보호’, ‘기본값’도 적용합니다.

- `installObjectValue`는 입력이면 `isShownName`, 규칙이면 이미 `isReservedName`으로 나눕니다. 경로별 쓰기와 보관까지 같은 판단을 잇습니다. 자기 조건으로 숨은 필드는 원본을 갖고 선택되지 않은 조각에만 있는 이름은 부모 키입니다. `receiveObject`, `parkValue`, `grantField`, `divideLoaded`, `holdEntry`, `completeWave`를 추적합니다. `ParkedValue`의 값과 부분 쓰기 여부만으로는 이번 파동에 도착한 객체를 구별할 수 없습니다. `writer === 'input'`인 첫 배치는 처리기에 적용하지 않습니다.
- 나타난 입력값·보관값·기본값을 보호합니다. 부모 키 유무와 다시 켜지는 파동을 바꿔 봅니다. 배열 교체는 새 행이고 이동은 관측을 이어받습니다. 길이 밖에는 쓰지 않습니다. 숨은 행에 쓸 때 `markSourceAncestors`가 같은 주소의 다른 종류의 `source`도 갱신하는지 확인합니다. **어떤 선언에도 없는 이름에 쓴 값은 부모의 키로 남기고 알리지 않습니다**([결정](../../behavior/DECISIONS.md#모델)의 ‘선언되지 않은 이름에 쓰는 주입’). 지금은 `readValidatedReturn`이 그런 대상을 버리고, `setValue`를 부른 쪽에 `InjectTargetMissing`을 던집니다. 모델이 쓰지 않는 배열의 길이 밖과 값이 없는 배열의 자리에서만 오류를 남깁니다. 비교 도구는 던진 오류를 차이로 세므로, 그 둘을 판정할 때는 `applyAndSettle.ts`의 `APPLIED`에 이 코드를 더해 값을 견줍니다. 조건이 없는 폼도 같으므로 경계 표의 출처 `undeclared-name` 14개로 먼저 고치고, 이 오류를 기대하는 시험, `settle/DETAIL.md`와 소비자 문서 `inject.md`를 함께 바꿉니다.

**선택된 처리기를 관측합니다.** `Integrated/Observation.lean`의 `seenH`와 `request`는 현재 처리기의 식별자와 그 필드의 공개값을 이전 관측과 비교합니다. 결정의 ‘주입의 실행’대로 마지막으로 적용된 처리기 하나가 처음 나타나거나 다시 나타날 때, 값이 바뀔 때, 값이 같아도 처리기 선언이 바뀔 때 실행합니다. 루트의 다른 값을 읽는 일은 구독을 만들지 않습니다.

`addTwin`은 종류별 첫 후보만 보관하고 `bindInjectionDeclarations`는 그 목록에서 처리기를 찾습니다. 각 좌표에 `SelectionPlan.contributions`의 모든 해당 후보를 연결해 `readSelectedHandler`가 고르게 합니다. `applySelection`에서 값이 같아도 처리기 교체 시 처리기를 대기열에 넣고 `settleFlips`의 이탈·재등장도 봅니다. `readInjectionSite`와 그 안의 `readSchemaSite`의 정적 정보와 `hasTypeConflict: false`를 자신·부모·루트에서 결정된 선언과 종류·충돌로 바꿉니다.

`followInjectionPath`와 `readInjectionStep`은 첫 후보를, `reachTarget`은 살아 있는 속성을 우선합니다. 요청과 적용 모두 보이는 종류를 따르고 숨었으면 선언 경로인지 확인해 보관합니다. ‘쓰기 순서’대로 계산식 뒤에 주입을 `orderFirings`의 선언 순위·행 위치·방문 순서와 반환 순서로 적용합니다. 마지막 쓰기만 남기면 먼저 지운 객체의 보관값이 되살아납니다. `isAdmitted`, `readTypedPath`, `readRecursiveLayoutKey` 안의 `readChildPosition`은 자기 좌표의 위치를 봅니다. 위치는 대표 좌표에만 있으므로 종류별 행을 두 순서로 검사합니다.

`compileGraph`의 동시 거부와 `readContributionFeature`·`collectSelectionRows`의 처리기 차단을 없앱니다. `fixedInjections`와 무관하게 처리기를 연결하되 재귀와 조건의 조합은 7까지 `ref`로 막습니다. `injects`, `rowTypes`, `hidden-inject-then-open`, `frozen-inject`, `entry-default-over-inject`, `last-inject-only`, `inject-reads-wave-start`, `inject-beyond-length`, `object-deleted-and-written-in-one-wave`, `object-written-in-one-wave`를 확인합니다. `publicationRefreshDefinition.test.tsx`는 ‘같은 값 쓰기’대로 원본 `'2'`에 숫자 `2`를 쓰면 원본도 숫자가 되는지와 입력 갱신을 검증합니다.

## 7. 선택 전에 재귀를 끊고 조건과 위치 읽기를 엽니다

**먼저 컴파일이 끝나야 합니다.** `compileField`가 `isPropertyShell` 검사 전에 `compileSelectionField`로 가면 선택된 객체가 `compileChildren`을 바로 부릅니다. 거부만 풀면 구조 한도가 작동하기 전에 끝없이 컴파일할 수 있습니다. `recursiveProperties`로 선택 전에 재귀를 알아보고 선택된 객체도 `compileFieldLayout`처럼 전개를 미룹니다. `compilePropertyRegion`은 선언별 영역을 공유하고 `compileItemTemplate`은 조상 항목을 재사용합니다. 영역의 `...unit`이 부모의 선택·조건 표도 공유하는지와 영역 루트 이름을 확인합니다.

결정의 ‘조건 없이 자신을 참조하는 객체’대로 값이 없어도 자식은 나타납니다. 기본값 `null`은 자식이 나타난 뒤에 적용되므로 재귀를 끊지 못합니다. 수용한 `null`, 거짓 조건이나 배열 끝에서 멈춥니다. `relive`와 쓰기의 `reachTarget`에서 펼치는 경우를 검사합니다. `exceedsDepth`가 각 이름의 첫 자식을 따라가면 미선택 조각의 원본도 셉니다. 첫 읽기의 고정 선언과 실제 깊이를 구분합니다. `structureLimit.ts`의 재귀 깊이 512와 생존 필드 1,000,000개 경계를 넘으면 입력 전체를 버립니다.

- `bindDirectGate`의 선행 조건은 `resolveRead`를 지나도 판정값이어야 합니다. 이 함수의 `ancestors.push(at)`는 지워도 실패하는 시험이 없으므로, 필요한 폼을 찾아 시험으로 남기거나 지웁니다. `bindRecursiveRead`의 `RecursiveRead`에는 지금 `host`와 `read`만 있습니다. `readGate`를 보존하지 않으면 `active`가 있는 배열 재귀 46개 중 29개에서 안쪽 필드가 사라집니다. 보존만 하면 9개가 더 깊은 곳에서 다시 틀리며, 아래의 순위가 원인인지는 확인하지 않았습니다. `resolveGateHost`, `climbUnits`의 정적 부모와 실제 조상을 구별합니다. `bindArgumentReaders`가 선택 식보다 재귀 읽기를 먼저 고르므로 선택된 식의 식별자와 인수가 보존되는지도 미결입니다.
- `rankConditions`는 `level * LEVEL_SPAN`부터 순위를 매깁니다. `initializeOccurrences`와 `switchRegion`은 깊이를 더하지 않고 순위를 복사합니다. 같은 틀을 거듭 쓰면 같은 순위이므로 바깥 판정이 먼저 끝나도록 실제 깊이와 틀 안의 의존 순서를 함께 지킵니다. `enqueue`는 같은 `revision`에 두 번 넣지 않습니다. 새 영역도 `applyLayout`의 되풀이에서 같은 구조 단계에 결정되는지, `findFormer`가 전제한 같은 틀인지, `retryPending`의 `isAttached`가 재귀 속성에서 필요한지 검증합니다.
- `resolveArgument`에서 참조 폼의 `KEY` 차단을 없앱니다. `bindKeyRead`가 영역 안의 선언과 그 뒤의 미선언 키를 구별하고 실제 인스턴스에서 읽게 합니다. `ungatedReferences`가 고르던 루트·상대 읽기는 재귀를 지나는 자리로 한정합니다. 통과하면 조건·재귀의 동시 거부와 참조 전용 재시도, `ungatedReferences`를 없앱니다.

**두 결함과 위치 읽기를 함께 봅니다.** ‘끝자리 자르기’와 ‘항목을 따르는 동일성’대로 행은 이동해도 같은 행이며 식은 그 위치의 새 공개값을 봅니다.

| 증거 | 고칠 경계와 판정값 |
| --- | --- |
| `recursive-property-read-whole` | 조건이 없는 폼에서는 고쳐져 있습니다. `expandPropertyRegion`이 껍질을 통째로 읽던 구독을 같은 출현의 외부 독자로 등록합니다. 조건과 함께 연 뒤에도 `wave/__tests__/recursion.test.ts`에서 `/top/next/x`를 2에서 8로 바꾸면 `seen`은 8이어야 합니다. 이 자바스크립트 식은 정답 도구 범위 밖입니다. |
| `recursive/relative-position` | `resolveRead`가 상대 읽기를 재귀에 넘기기 전에 `resolvePosition`으로 보냅니다. 실제 출현에서 올라가 그 배열 인스턴스의 셀에 묶습니다. 바깥 행의 `d`는 2, 안쪽은 4입니다. |
| `recursive/shell-then-position` | 처음 닫힌 영역을 펼치면 `flushRebinds`에서 경로와 구독을 함께 갱신합니다. `d`는 빈 값, 7, 10 순입니다. |
| `recursive/trimmed-position` | `markTrimmedPositions`의 `listPlacesBelow`는 영역 안으로 내려가지 않습니다. 끝을 자른 배열의 공개값과 길이를 읽고, 끝에서 잘린 `null`을 읽는 `d`는 비어야 합니다. |
| `recursive/row-inserted-before` | 조건이 없는 폼에서는 고쳐져 있습니다. 재귀 속성이나 배열을 지나는 경로는 셀에 묶고(`resolvePosition`), 셀이 지나온 위치마다 구독합니다. `/branch/next/r` 앞에 3을 끼우면 `d`는 2에서 4가 됩니다. |

조건이 없는 폼에서는 재귀를 지나 위치를 읽는 식을 거부하지 않습니다. 조건과 함께 열 때는 경계 표의 출처 `recursive`와 `recursive-positions`의 정답과 `models/Checks/Scenes/RecursiveGate.lean`, `RecursiveGateLimit.lean`의 조건을 확인합니다. 재귀를 유한하게 펼친 대조 폼, 다시 닫았다 여는 폼과 한도 실패 뒤 정상 입력도 비교합니다.

## 8. 수명을 한 방법으로 기록하고 통째로 읽는 객체를 고칩니다

결정의 ‘로드와 마운트’, ‘배열’, ‘비활성 목록 순서’를 따릅니다. 같은 수명은 핸들을 유지하고 떠난 필드는 이전 원본과 순서를 남깁니다. `diffLifetimes`는 `markArraysBelow`가 배열이나 재귀 영역을 표시해 `hasArraysBelow`가 참이면 대상 아래의 직전 목록을 훑고 `admitSubtree`로 다시 내려갑니다. `diffInjectionLifetimes`도 바뀐 외부 배열과 영역을 따로 봅니다. `retireItem`은 `liveCount`를 줄이고 직접 끄므로 `recordFlip`에는 남지 않습니다.

생성·종료 때 남긴 기록으로 바뀐 수명만 순서대로 정리합니다. `settleBaseline`은 뒤집힘이 있을 때만 넘기고 `collectGateLifetimes`는 새 부모가 함께 받아들인 자식 등 중복을 뺀 뒤 정렬합니다. `collectChanged`는 선택 좌표에서만 현재 살아 있는 후보를 찾습니다. `readInactiveWork`는 숨은 필드나 남은 비활성 기록이 있을 때만 실행합니다. 붙어 있는 필드 수와 `liveCount`를 비교하는 안은 `instantiate`, `retireItem`, 영역에서 재사용한 루트와 실패 복구까지 다시 세어 일치해야 합니다. `liveCount`에서 제외하는 가상 그룹을 섞지 않습니다. `savePreviousOriginals`는 이미 로드와 부분 재설정에서 경로와 관계없이 호출합니다.

`contractGates`와 `hasSourceDependentLayout`을 없앱니다. 거부는 줄지 않습니다. 조건·주입 없는 잎 쓰기는 수명 정리와 비활성 경로 수집, 다른 종류 탐색에 새로 들어가지 않아야 합니다. 배열 옆 키 하나를 병합할 때 행 수만큼 방문하지 않는지 확인합니다. `freeRanges`는 그래프별 시작점만 저장합니다. `instantiate`가 행에는 `count`, 루트를 공유하는 영역에는 `count - 1`칸을 쓰므로 한 그래프가 두 역할에 쓰이지 않는지 검증합니다. 섞인다면 길이까지 구분해야 합니다.

그다음 `date-object-with-fields`를 고칩니다. 모델에는 `Date`가 없습니다. 결정의 ‘입력값 수용’과 엔진 `DETAIL.md`의 일반 객체 외에는 참조 하나로 둔다는 규칙을 적용합니다. `buildOutput`은 통째로 읽어도 `isAdmitted`는 자식을 허용하고 `setObjectSource`는 수용한 `null` 전환에만 자식을 다시 살핍니다. 통째로 수용한 객체 아래도 닫고 그 상태가 바뀔 때만 자식을 다시 판정합니다. `readLiveChildren`이 이전 목록을 재사용하지 않도록 부모의 변경을 기록합니다. `step-reference/engine-readings/acceptanceReading.test.ts`와 객체 단일 타입에서 일반 객체·`Date`·일반 객체 순으로 바꾸고 자식 기본값 유무, 자식 소멸과 원본 참조를 확인합니다.

## 9. 한 번만 컴파일합니다

‘선언 순서’, ‘현재 속성’, ‘결과 재사용’에 따라 `compileGraph.ts`에서 `compileRoot`를 한 번만 부릅니다. 선언 방문 중 처리기를 모으고 틀이 다 모이면 읽기를 연결해 `finalize`와 `bindCoordinates`로 마칩니다. `directGates`, 경로 선택용 `hasGate`·`hasInjection`·`hasReference`와 중간 거부 `unboundCondition`, 재시도를 없앱니다. 03 경계는 보존합니다.

합치기 전에 고정·조건 경로 모두로 열리는 폼의 선언·좌표·읽기·결과를 대조합니다. `inheritsSelectedGate`는 선택된 조상의 조건을 상속할 때 필요합니다. 시험용 `Instrument`와 `readTarget`의 `segments` 유지 여부와 파일 배치는 마지막에 정합니다.

### 폼 전체를 보는 표시와 읽는 곳

‘생략’은 해당 선언이 없을 때 할 일이 없는 검사입니다. ‘결과’는 연결·허용·값·수명·보고 순서가 달라질 수 있어 같은 동작을 보존해야 하는 자리입니다. 선언 위치의 색인은 남길 수 있습니다.

| 표시 | 읽는 곳과 판단 |
| --- | --- |
| `hasGate`, `hasInjection`, `hasReference` | 첫 컴파일이 거부되면 `readAdmissionFeatures`가 조건·주입·참조를 확인하고 `compileGraph`가 재시도와 거부를 정합니다. `readBindingFeature` → `readContributionFeature`와 `compileRoot`가 주입을 허용하고 연결합니다. |
| `recursiveProperties` | `readAdmissionFeatures`가 활성 경로에서 같은 바인딩 키를 다시 만나면 집합을 만들고 재귀 속성의 선언을 넣습니다. 행만 재귀이면 빈 집합입니다. `compileGraph`·`compileRoot`는 허용 여부, `compileField`·`compileItemTemplate`·`isReferenceEdge`는 재귀 경계, `resolveArgument`·`bindOuterRead`는 읽기 연결을 정합니다. |
| `directGates` | `readBindingFeature`와 `collectSelectionRows`가 `readContributionFeature`로 조건을 허용하고, `bindUnitRules`가 직접 조건을 연결합니다. `compileRoot`가 `contractGates`와 `bindCoordinates`로 전달합니다. |
| `allowsSourceLayouts` | `readAdmissionFeatures`는 조건이 없고 주입이나 참조가 있을 때 허용합니다. `compileVirtualField`와 `compileField` → `readKindBits`가 가상 그룹과 겸용 필드를 열고, `compileRoot`가 유한 참조의 제한을 켭니다. |
| `sourceLimits` | `compileRoot`가 조건과 재귀가 없는 참조 폼을 다시 컴파일할 때 모든 단위가 공유합니다. `bindSourceRoutes`는 고정 컨테이너 기본값·미선언 키 읽기·가상 그룹·행이나 튜플 자리가 선언된 겸용 필드를, `bindSelectionPlan`은 한 참조의 플래그 식 중복을 기록합니다. 기본값·키 읽기·중복 식 중 하나라도 있으면 `compileRoot`가 행이나 튜플 자리를 선언한 겸용 필드를 먼저 `array`로, 가상 그룹을 `virtualGroup`으로 거부합니다. 기본값과 제한 대상이 서로 다른 주소여도 폼 전체가 닫힙니다. 03에서 아래 두 결함을 고칠 때까지 결과에 닿는 제한입니다. |
| `contractGates` | `bindCoordinates` → `bindEquations`는 조건 평가기를 고릅니다. `createCalculator`는 자식 변경·비활성 기록을, `allocateState`는 읽기 후보를 만듭니다. `settleBaseline`은 뒤집힘을 보관합니다. `readTarget`은 숨은 배열 편집, `setMembers`는 원본 변경 추적, `installContext`는 변경 표시, `orderGateReports`는 충돌 목록이 없을 때 여러 보고의 정렬을 바꿉니다. 결과가 같다고 단정할 수 없습니다. `evaluateGuard`·`setSelectedFailure`의 실패 기록과 `collectChanged`의 후보 교체는 조건·선택이 없을 때만 생략해도 됩니다. |
| `hasSourceDependentLayout` | `bindSourceRoutes`가 기록합니다. `createCalculator`, `settleBaseline`, `reliveGroup`은 수명 기록을 바꾸고 `installHandlerWrite`는 적용 직전 경로를 다시 풉니다. 고정 경로에서는 생략할 수 있습니다. |
| `hasRecursiveLayout` | `compilePropertyRegion`·`compileItemTemplate`이 기록합니다. `refuseExcessDepth`와 `recordFlip` 안 `isTooDeep`의 한도, `orderByLayout` 안 `readLayoutKey`의 순서, `buildReading`과 `readRequired`의 필수 여부가 결과에 닿습니다. `beginOperation`은 주입 없이도 영역 기록을 만들고 `notifyItems`는 외부 독자를 깨우며 `markInjectionReach`는 도달 범위를 반복 전파합니다. 주입도 재귀도 없을 때 이 일은 생략합니다. `isOutputRead`는 `produced`인 곳에서 실제 독자 검사를 생략해 더 계산합니다. 구독을 옮긴 뒤 이 예외를 없앱니다. |
| `hasContainerDefaults`, `hasContainerInjections`, `hasMaskedInjections` | 각각 `bindCoordinates`, `bindInjectionDeclarations`, `markInjectionReach`가 기록합니다. `readEntryDefault`의 부모 기본값 탐색, `markChanged`의 조상 처리기 탐색, `observeHandlers`와 `readRootProjection`의 가려진 위치 검사만 생략합니다. `markInjectionReach`는 정적 `graph.omitTrailingEmpty`만 보므로 선택으로 켜지는 경우도 확인합니다. |
| `injectionFacts` | `beginOperation`에서 주입과 재귀가 모두 없으면 기록 생성을 생략합니다. `readInjectionSite`와 `readSchemaSite`는 실제 스키마를 읽으므로 결과에 닿습니다. `state.injections`가 있을 때만 `publishGroups`가 통지하고 `diffInjectionLifetimes`와 `readLiveChildren`이 영역 변경을 봅니다. |

`compileItemTemplate`·`compileUndeclaredTail`은 `directGates`와 공용 `compilation`을 넘기고 `compilePropertyRegion`은 단위를 복사합니다. `isRecursive`와 `isPropertyRegion`은 `resolveRead`의 `crossesRecursion`이 읽는 단위별 표시이며, `isPropertyRegion`은 `compilePropertyRegion`·`compileField`도 읽습니다.

두 최소 반례는 객체 루트에 `$defs.D = {type: "array", default: []}`와 속성 `d = {$ref: "#/$defs/D"}`를 둡니다. `sourceLimits`의 최종 거부만 빼면 다음 문제가 생깁니다.

- `shared-ref/limits/rows`는 속성 `u = {type: ["object", "array"], items: {type: "number"}}`를 둡니다. `{u:[4]}`에 `{u:{}}`를 병합하면 모델에서 사라진 `/u/0`에 엔진은 4를 남깁니다.
- `shared-ref/limits/group`은 숫자 속성 `s`와 `options.virtual.g.fields = ["s"]`를 둡니다. `{s:1}`에 `{s:2}`를 병합하면 `s`와 출력은 2로 바뀌어도 `g.value`는 `[1]`에 머뭅니다. 모델 도구는 그룹을 독립 필드로 기록하지 않습니다. 그룹 값은 ‘가상 그룹’ 결정에 따라 구성원과 대조합니다.

`shared-02`에서 거부된 547개 중 이 제한만 빼면 114개가 열립니다. `array` 78개 중 29개는 행이 남고 41개는 예외가 나며 8개는 일치합니다. `virtualGroup` 36개는 실제 필드와 출력이 모두 일치하지만 35개에서 구성원을 바꿔도 그룹 값이 바뀌지 않습니다. `shared-02/inject/target/group/0/load` 한 개는 그룹 값도 일치하고 도구의 개별 값 목록에 그룹이 빠진 차이만 남습니다.

시험의 `createEngineState.ts`는 `contractGates`와 `hasSourceDependentLayout`으로 제품의 기록 할당을 재현합니다. `stateLayout.test.ts`는 `injectionFacts`와 `hasRecursiveLayout`으로 기록 생성을 검증합니다. `listReaderDifferences`는 재귀일 때 외부 독자·셀·위치 구독 대조를 생략하므로 7에서 보강합니다.

`src/core/engine/processes/compile/compile.ts`의 `blueprint`는 `hasChildTargets`로 대상 검사를, `hasExpressions`·`hasWatch`로 식 준비와 개발용 동결을 생략합니다. `collectSchemaCapabilities`는 `hasExpressions`로 중복 탐색을, `getFeatureNodeIndex`·`captureDetachedFieldNodeReads`는 `hasWatch`로 무관한 일을 건너뜁니다. `isBranchless`는 `collectDeclarations`·`resolveNodeTypes`·`resolveStaticTypes`에서 소유자 기록과 타입 필터링을 줄입니다. `hasRecursiveShapes`는 `blueprint`에서 지연 확장을 위한 접근자와 동결 여부를 정합니다. 이들은 계산 경로를 고르지 않습니다.

단계마다 바뀌는 `DETAIL.md`를 먼저 고치고 해당 시험, 모델 비교와 `yarn bench:growth`를 실행합니다. 마지막에 `tools/engine-tests/lists/failing-tests.tsv`의 02 행과 정답표·장면의 02 사유가 없어야 합니다. 단순 폼의 호출 수는 늘지 않아야 합니다. 거부 이름이 바뀌면 실제 폼과 새 원인을 기록합니다. `../00-floor/WAVE-ENGINE.md`의 ‘평가 기준’과 저장소 `TESTPOLICY.md`대로 전체 시험과 기대 실패를 양방향으로 대조하고 빌드, 린트, 타입 검사를 확인합니다. 보고 순서처럼 모델이 정하지 않은 차이는 실제 폼과 양쪽 결과를 제시하고 결정합니다.
