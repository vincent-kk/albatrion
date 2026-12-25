# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다.

| 이름 | 입력과 모델의 결과 | 엔진의 결과 | 나온 비율 |
| --- | --- | --- | --- |
| `date-object-with-fields` (모델에 없습니다. 시험은 `step-reference/engine-readings/acceptanceReading.test.ts`의 "keeps accepted non-plain objects and null whole at a branch") | 객체 필드가 `Date`처럼 통째로 읽는 값을 받으면 선언된 자식은 보이지 않습니다. | 자식이 보입니다. 자식에 기본값이 있으면 `Date`를 잃습니다. | 묶음에 없는 모양입니다 |
| `output-setting-beside-a-reference` | 대상과 사용하는 자리가 같은 출력 설정을 적으면 사용하는 자리가 이깁니다. | 대상의 `omitEmpty`와 `omitTrailingEmpty`가 이깁니다. | 묶음에 없는 모양입니다 |
