# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `nothing-given-around-a-field`([originals-of-a-moved-row](../../../tools/model-scenes/boundary-answers/originals-of-a-moved-row.jsonl)의 `*/number/field/row without it/*`, `*/number/piece/row/*`, `*/number/piece/row without it/*` 54개) | `r`의 첫 자리는 `p`를 `{properties: {x: {type: 'number'}}}`로, 그 뒤의 자리는 `/a === 1`일 때 숫자로 선언합니다. `{a: 0, r: [{p: {x: 7}}]}`로 열고 앞에 `{}`를 넣은 뒤, 처리기가 `a`를 1로 바꾸면서 밀린 행에 `{}`를 줍니다. 숫자 `p`는 보관하던 `{x: 7}`을 읽지 못하고 받은 것도 없으므로 원본은 끝나며, 넣은 행을 지우면 `r`은 `[{}]`입니다. | `r`이 `[{p: {x: 7}}]`로 돌아옵니다. 준 객체가 보이던 것과 같으면 설치를 건너뛰고(`installField`), 조각에 적은 이름은 준 것이 없다는 사실이 나타나는 필드에 전해지지 않습니다(`installObjectValue`). 행을 옮기지 않고 조건으로 꺼도 같습니다. 미러에 올린 `fc4cf8a1e2`도 같습니다. | `boundaryAnswers.workload.test.ts`의 `DEFERRED`. 경계 표에서 54개 |
