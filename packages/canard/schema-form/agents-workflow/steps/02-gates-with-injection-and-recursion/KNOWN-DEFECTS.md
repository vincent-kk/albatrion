# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `recursive-tuple-and-rest` (7절) | 루트의 `n`은 `prefixItems: [a]`, 객체 `a`의 `n`은 `prefixItems: [a], items: a`입니다. `{}`에 `{"n":[{"n":[{},{}]}]}`을 병합하면 두 행이 생깁니다. | `/n/0/n/1`에서 `No parent record or child entry for an arriving lifetime`으로 실패하고 다음 입력에 행이 남습니다. | 경계 표의 `recursive-reads/tuple and rest are one definition, two rows at once`와 `recursive-reads/tuple and rest are one definition, then another input`이 미룬 목록에 있습니다. |
| `date-object-with-fields` (8절) | 객체 필드가 `Date`처럼 통째로 읽는 값을 받으면 선언된 자식은 보이지 않습니다. | 자식이 보입니다. 자식에 기본값이 있으면 `Date`를 잃습니다. | 모델에 `Date`가 없습니다. `step-reference/engine-readings/acceptanceReading.test.ts`의 "keeps accepted non-plain objects and null whole at a branch"가 실패로 등록되어 있습니다. |
| `report-order-of-shared-definitions` | `$defs: {D: {s}}`, `properties: {z: $ref D, m, a: $ref D}`에서 `D.s`와 `m`의 주입이 모두 던지면, 실패는 필드가 놓인 순서대로 `/z/s`, `/m`, `/a/s`로 보고해야 합니다. 폼의 값에는 영향이 없습니다. | `/a/s`, `/z/s`, `/m`의 순서로 보고합니다. 보고를 정렬하는 `compareContributions`가 공유한 템플릿을 처음 지은 자리의 순위를 비교합니다(`orderGateReports`, `collectRuleFailureReports`). 자리의 순위를 이어 붙이는 `climbRank`는 처리기가 있는 폼을 컴파일할 때만 씁니다. | 모델은 보고의 순서를 정하지 않습니다. 등록된 시험은 없고, 나온 비율은 재지 않았습니다. |
| `source-of-a-container-a-leaf-holds` (6절) | `c`는 `on === 1`이면 숫자이고 아니면 `a`가 있는 객체의 배열입니다. `{"on":1,"c":[{"a":1}]}`로 열고 처리기가 `/c/0/a`에 5를 쓰면 `c`의 `source`는 `[{"a":5}]`입니다. | 원본에는 5가 저장되지만 `source`는 `[{"a":1}]`을 보입니다. 숫자가 통째로 가진 값의 안을 고친 쓰기는 숨은 배열의 행을 바꾸지 않는데, `readAssembledSource`는 숨은 배열의 행에서 `source`를 조립합니다. 값과 출력은 모델과 같습니다. | 모델은 `source`를 답하지 않습니다. 처리기가 `/c`에 배열을 통째로 주면 맞습니다. 손으로 쓴 폼 하나에서 나왔습니다. |
