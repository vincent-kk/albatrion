# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다.

| 이름 | 입력과 모델의 결과 | 엔진의 결과 | 나온 비율 |
| --- | --- | --- | --- |
| `date-object-with-fields` (모델에 없습니다. 시험은 `step-reference/engine-readings/acceptanceReading.test.ts`의 "keeps accepted non-plain objects and null whole at a branch") | 객체 필드가 `Date`처럼 통째로 읽는 값을 받으면 선언된 자식은 보이지 않습니다. | 자식이 보입니다. 자식에 기본값이 있으면 `Date`를 잃습니다. | 묶음에 없는 모양입니다 |
| `output-setting-beside-a-reference` | 대상과 사용하는 자리가 같은 출력 설정을 적으면 사용하는 자리가 이깁니다. | 대상의 `omitEmpty`와 `omitTrailingEmpty`가 이깁니다. | 묶음에 없는 모양입니다 |
| `recursive/row-inserted-before` | 재귀 속성을 지나 배열의 자리를 읽는 계산식 `/branch/next/r/0 + 1`은, 앞에 행 3이 끼어들면 4입니다. | 2가 남습니다. 이런 경로의 독자는 마지막 대상만 구독해, 그 배열의 행이 밀리는 것을 모릅니다. | 묶음에 없는 모양입니다. 검토에서 겨눈 18개 중 8개 |
| `recursive-property-read-whole` (모델이 받지 않는 식입니다. 시험은 `wave/__tests__/recursion.test.ts`의 "gives a formula that reads a recursive property as a whole what is written below it") | `top`이 `{ x, next }`를 되풀이하는 객체이고 `seen`이 `((/top/next) \|\| {}).x`를 계산합니다. `/top/next/x`를 2에서 8로 바꾸면 `seen`은 8입니다. | 2가 남습니다. 재귀 영역을 펼치면서(`expandPropertyRegion`, `switchRegion`) 템플릿과 좌표를 바꾸는데, 그 자리를 읽던 규칙의 등록을 옮기지 않습니다. 원인과 시험해 본 수리는 [검토](../01-gates-second-half/records/inputs/reviews/outputs-of-leaving-readers.md)에 있습니다. | 묶음에 없는 모양입니다 |
