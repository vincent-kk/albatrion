# 02에서 고칠 결함

미룬 결함 가운데 이 단계에서 고칠 것입니다. 적는 방법은 [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)과 같습니다. 이 단계를 닫을 때 비어 있어야 합니다. 고치는 방법과 확인할 폼은 괄호의 [설계](DESIGN.md) 절에 있습니다.

| 이름 | 입력과 바른 결과 | 엔진의 결과 | 시험과 나온 비율 |
| --- | --- | --- | --- |
| `position-read-in-an-object`([폼과 모델의 답](../../../tools/model-scenes/boundary-answers/read-below-a-choice.jsonl)의 `a position written into an object/*`) | `k`는 `{properties: {e: {type: 'number'}}}`이고 `{k: {e: 1}}`로 엽니다. 처리기가 `/k/0`에 7을 주면 객체의 키 `0`이 되어 `k`는 `{0: 7, e: 1}`입니다. 조건 `/k/0 === 7`은 배열의 위치를 묻으므로 거짓이고, 그 조건의 필드 `z`는 나타나지 않습니다. | `z`가 나타나 기본값 5를 받고 `z`의 처리기가 실행됩니다. 조건이 객체의 키 `0`을 위치로 읽기 때문입니다. | `boundaryAnswers.workload.test.ts`의 `DEFERRED`. 배열과 객체를 오가는 조건을 뽑은 4,239개 중 76개 |
