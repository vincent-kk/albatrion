# 엔진에서 합치지 않은 비슷한 구현

`src/core/engine`에서 같은 규칙을 여러 번 적은 곳을 조사하고, 결과가 같은 것만 한 곳으로 모았습니다. 아래는 비슷해 보이지만 남겨 둔 것과 그 이유입니다. 합치기 전에 어느 동작이 맞는지, 또는 하나로 만든 코드가 정말 읽기 쉬운지를 먼저 정해야 합니다.

근거는 두 가지로 구별합니다. "실행"은 같은 입력으로 두 구현을 돌려 비교한 결과이고, "읽음"은 본문을 읽은 판단입니다.

## 결과가 다른 것

| 구현 | 무엇이 다른가 | 근거 |
| --- | --- | --- |
| `sameValue`, `isSameOutput`, `isDeepSame`, `sameModelValue`, `sameInputEmission` | 프로토타입이 없는 객체, 배열의 빈칸, 심벌 키, 키 순서, 값이 `undefined`인 속성을 다르게 다룹니다. | 실행 |
| `intersectKinds`(`solveKinds`)와 `intersectAllowedTypes` | `[number, integer]`와 `[integer]`의 교집합에서 앞은 `integer`를 두 번, 뒤는 한 번 돌려줍니다. | 실행 |
| `sameList`와 winglet의 `primitiveArrayEqual` | `sameList`는 앞 배열의 빈칸을 건너뛰고, `primitiveArrayEqual`은 빈칸을 값과 다르다고 봅니다. | 실행 |
| `toRestKey`와 `joinPointer` | `toRestKey`는 앞에 `/`를 붙이지 않습니다. | 실행 |
| `isStringList`와 `populateVirtualNodes`, `validateControlGroups`의 이름 목록 확인 | `isStringList`는 빈칸이 있으면 거부합니다. 나머지는 빈칸을 건너뛰어, 이어지는 다른 검사가 오류를 냅니다. | 읽음 |
| `isUnionStepOff`와 `isOffBranch` | `oneOf`와 `anyOf`를 함께 가진 곳에서 형제 분기로 보는 범위가 다릅니다. | 읽음 |
| `resolveGateHost`와 `resolveRead`의 `climb` | 최상위를 넘어 올라갈 때 앞은 `undefined`, 뒤는 위치 `-1`을 돌려줍니다. | 읽음 |
| `copyOnEntry`, `copyCallerInput`, `copyDeclaredInput`, `copyLoadData`, `freezeValueCopy` | 순환, `undefined`, 배열의 빈칸을 다르게 다룹니다. | 읽음 |

청사진 쪽의 두 쌍은 [BLUEPRINT-INPUT-DIFFERENCES.md](BLUEPRINT-INPUT-DIFFERENCES.md)에 있습니다.

## 절차가 달라 합치면 더 어려운 것

모두 본문을 읽은 판단입니다.

- **`dispatchContextChange`와 `dispatchResetSubtree`는 공개 쓰기의 공통 틀 `runFieldNodeWrite`를 쓰지 않습니다.** 열린 `batch` 안에서 실패했을 때 다른 쓰기는 오류를 바로 던지지만, 이 둘은 사슬의 끝까지 모읍니다.
- **`dispatchRequest`는 `enterNonSettleEntry`를 쓰지 않습니다.** 요청의 종류를 확인하는 순서가 중간에 끼어 있습니다.
- **`exitFieldNodeChain`과 `flushQueuedEvents`의 상태 변경 알림과 중단 뒷정리.** 폼이 다시 만들어졌을 때 거쳐 간 런타임을 기록하는 방법이 다릅니다.
- **`queueValidationFrame`과 `scheduleAfterValidationFrame`.** 뒤의 함수는 프레임이 온 뒤에도 작업이 실행될 때까지 시간 제한이 살아 있습니다.
- **예산 거부를 기록하는 네 곳**(`runFixedInjectLayer`, `installChargedDefault`, `flushLayoutProposals`, `refuseExhaustedExtent`). 함께 쓸 부분이 대입 두 개뿐이고, 끝맺음과 보고하는 속성이 다릅니다.
- **강한 연결 묶음을 구하는 두 곳**(`rankComponents`, `groupWaits`). 알고리즘은 같지만 묶음이 완성될 때 하는 일이 다르고, 한쪽은 정착할 때마다 실행됩니다.

## 한 규칙이라 나누지 않은 긴 함수

함수는 서로 다른 일이 섞였을 때만 나눴습니다. 다음은 복잡도가 높아도 한 규칙을 순서대로 적은 것이라 그대로 두었습니다.

- `replaceExpressionPaths`, `readEqualityNumber`, `readEqualityString`은 글자를 하나씩 읽는 분석기입니다. 상태를 나누면 흐름이 끊어집니다.
- `inferAllowedTypes`는 종류를 추론하는 단계를 우선순위대로 적었고 자기 자신을 다시 부릅니다.
- `isSoleStaticContribution`은 빠른 길을 쓸 수 있는 조건의 목록입니다.
- `collectDeclarationWarnings`는 선언 하나를 두고 경고마다 조건을 하나씩 확인합니다.
- `applySchemaContribution`은 키워드마다 합치는 방법을 고르는 분기입니다.
- `collectIfGateReadNames`는 키워드마다 읽는 이름을 증명하는 분기입니다.
- `collectDeclarations`, `getResourceIndex`, `dispatchValidate`, `queuePublishedChanges`, `flushQueuedEvents`는 나눌 수 있는 일을 꺼낸 뒤 남은 본문입니다. 남은 것은 차례대로 해야 하는 순회나, `try`와 `finally`로 묶인 순서입니다. 더 꺼내면 함께 바뀌는 지역 변수를 여러 함수가 주고받아야 합니다.
- `readFieldNodeWatchValues`는 이전 기록을 확인한 뒤 값을 읽고 새 기록을 남기는 순서가 한 묶음입니다. 기록하는 부분을 꺼내면 이전 기록을 읽는 시점이 늦어집니다.
- `resolveReference`는 테스트가 실행하지 않는 부분이 많아 건드리지 않았습니다. Node의 V8 커버리지(`NODE_V8_COVERAGE`)를 켜고 unit 프로젝트를 실행했을 때, 함수 본문의 글자 중 74%가 실행됐습니다. 실행된 비율일 뿐 결과를 검사했다는 뜻은 아닙니다.

`calculate/processes/settle`은 계산 모델이 확정되면 다시 나뉠 수 있어 중복만 정리했습니다.
