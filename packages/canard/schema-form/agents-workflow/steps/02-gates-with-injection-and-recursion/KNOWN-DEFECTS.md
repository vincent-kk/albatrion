# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `output-setting-beside-a-reference` (4절) | 대상과 사용하는 자리가 같은 출력 설정을 적으면 사용하는 자리가 이깁니다. | 대상의 `omitEmpty`와 `omitTrailingEmpty`가 이깁니다. | 정답표에 이 이름의 폼이 하나 있고 미룬 목록에 있습니다. |
| `inject-undeclared-name` (6절) | 주입이 선언에 없는 이름 `/box/t`에 5를 쓰면 `box`의 키로 남고, 아무것도 알리지 않습니다. | 값을 버리고 `InjectTargetMissing`을 던집니다. 조건이 없는 폼에서도 같습니다. | [겨눈 폼](records/inputs/lifted-refusals/undeclared-names.answers.jsonl) 14개 중 모델이 값을 쓰는 12개입니다. |
| `recursive/row-inserted-before` (7절) | 재귀 속성을 지나 배열의 자리를 읽는 계산식 `/branch/next/r/0 + 1`은, 앞에 행 3이 끼어들면 4입니다. | 2가 남습니다. 이런 경로의 독자는 마지막 대상만 구독해, 그 배열의 행이 밀리는 것을 모릅니다. | 경계 표에 이 이름의 폼이 하나 있습니다. [겨눈 폼](records/inputs/recursive-positions/anchors.answers.jsonl) 18개 중 8개가 틀립니다. |
| `recursive-property-read-whole` (7절) | `top`이 `{ x, next }`를 되풀이하는 객체이고 `seen`이 `((/top/next) \|\| {}).x`를 계산합니다. `/top/next/x`를 2에서 8로 바꾸면 `seen`은 8입니다. | 2가 남습니다. 재귀 영역을 펼치면서(`expandPropertyRegion`, `switchRegion`) 템플릿과 좌표를 바꾸는데, 그 자리를 읽던 규칙의 등록을 옮기지 않습니다. 시험해 본 수리는 [검토](../01-gates-second-half/records/inputs/reviews/outputs-of-leaving-readers.md)에 있습니다. | 모델 도구가 받지 않는 식입니다. `wave/__tests__/recursion.test.ts`의 "gives a formula that reads a recursive property as a whole what is written below it"이 실패로 등록되어 있습니다. |
| `date-object-with-fields` (8절) | 객체 필드가 `Date`처럼 통째로 읽는 값을 받으면 선언된 자식은 보이지 않습니다. | 자식이 보입니다. 자식에 기본값이 있으면 `Date`를 잃습니다. | 모델에 `Date`가 없습니다. `step-reference/engine-readings/acceptanceReading.test.ts`의 "keeps accepted non-plain objects and null whole at a branch"가 실패로 등록되어 있습니다. |
