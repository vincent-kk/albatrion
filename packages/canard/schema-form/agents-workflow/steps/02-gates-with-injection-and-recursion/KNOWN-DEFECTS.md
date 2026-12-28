# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `output-setting-beside-a-reference` (4절) | 대상과 사용하는 자리가 같은 출력 설정을 적으면 사용하는 자리가 이깁니다. | 대상의 `omitEmpty`와 `omitTrailingEmpty`가 이깁니다. | 정답표에 이 이름의 폼이 하나 있고 미룬 목록에 있습니다. |
| `recursive-object-and-array` (4절) | 재귀 영역의 `u`가 객체와 배열을 함께 받으면 03까지 `array`로 거절합니다. | 열고 `/b/n/u`를 `{k:4}`에서 `[1]`, 다시 `{k:7}`로 바꾸면 `segments`를 읽다가 실패합니다. | 경계 표의 `recursive-reads/object and list field in a region turns`와, 이름이 `read from outside`로 끝나는 폼입니다. 모델 도구는 첫 변경까지만 답합니다. |
| `inject-undeclared-name` (6절) | 주입이 선언에 없는 이름 `/box/t`에 5를 쓰면 `box`의 키로 남고, 아무것도 알리지 않습니다. | 값을 버리고 `InjectTargetMissing`을 던집니다. 조건이 없는 폼에서도 같습니다. | 경계 표의 출처 `undeclared-name` 14개가 모두 미룬 목록에 있습니다. 모델은 그 가운데 12개에서 값을 씁니다. |
| `recursive-tuple-and-rest` (7절) | 루트의 `n`은 `prefixItems: [a]`, 객체 `a`의 `n`은 `prefixItems: [a], items: a`입니다. `{}`에 `{"n":[{"n":[{},{}]}]}`을 병합하면 두 행이 생깁니다. | `/n/0/n/1`에서 `No parent record or child entry for an arriving lifetime`으로 실패하고 다음 입력에 행이 남습니다. | 경계 표의 `recursive-reads/tuple and rest are one definition, two rows at once`와 `recursive-reads/tuple and rest are one definition, then another input`이 미룬 목록에 있습니다. |
| `date-object-with-fields` (8절) | 객체 필드가 `Date`처럼 통째로 읽는 값을 받으면 선언된 자식은 보이지 않습니다. | 자식이 보입니다. 자식에 기본값이 있으면 `Date`를 잃습니다. | 모델에 `Date`가 없습니다. `step-reference/engine-readings/acceptanceReading.test.ts`의 "keeps accepted non-plain objects and null whole at a branch"가 실패로 등록되어 있습니다. |
