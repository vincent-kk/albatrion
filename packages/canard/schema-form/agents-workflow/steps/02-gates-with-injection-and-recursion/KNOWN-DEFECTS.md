# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `number-key-beside-kept-rows`([hidden-rows](../../../tools/model-scenes/boundary-answers/hidden-rows.jsonl)의 `*/nothing/place/place written meanwhile` 10개, [regions-values](../../../tools/model-scenes/boundary-answers/regions-values.jsonl)의 `null/true/*` 16개) | 조각이 `/on === 1`일 때 `p`를 `{type: 'array', items: {type: 'number'}}`로 선언하고, `d`는 `/p/0`을 읽는 계산식입니다. `{on: 1, p: [1, 2]}`로 열고 `on`을 0으로 바꾸면 배열이 숨고 행은 보관됩니다. 이때 처리기가 `/p/0`에 4를 쓰면 객체의 키 `0`이 되어 출력은 `p: {0: 4}`이고, `d`는 4이며 `/p/0`을 읽는 조건도 4를 봅니다. | 출력에는 `p: {0: 4}`가 있지만 계산식과 조건은 값을 보지 못합니다. `d`는 1로 남고, `/p/0 === undefined`일 때의 필드 `r`이 사라지지 않습니다. 보관한 행이 없으면 바르게 읽습니다. 2단계에서 푸시한 `3ff251d5ff`도 같습니다. | `boundaryAnswers.workload.test.ts`의 `DEFERRED`. 경계 표에서 26개 |
