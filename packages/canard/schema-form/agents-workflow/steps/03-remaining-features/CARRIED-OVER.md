# 03으로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 틀린 값을 내는 결함은 여기가 아니라 [미룬 결함](KNOWN-DEFECTS.md)에 적습니다.

## 여러 타입을 받는 컨테이너를 열 때

- **판정할 폼이 있습니다.** 한 자리의 주인이 바뀌는 폼 1,277개입니다. 지금은 837개를 `union` 544개, `array` 272개, `options.terminal` 21개로 거부하고, 여는 440개는 모두 맞습니다. 뽑는 방법은 [기록](records/inputs/position-ownership/report.md)에 있고, 모양은 [사례](records/inputs/position-ownership/cases.md)에 있습니다. 일부는 경계 표의 `position-ownership`에 들어 있습니다.
- **노드를 만들 때 전략을 추측하지 않게 합니다.** `bindLifetimeRecord`는 읽기를 손에 든 채로 노드를 먼저 만들고, 뒤이어 진짜 형판과 전략을 붙입니다. 그래서 만드는 순간의 전략은 추측입니다(`fieldNodeFactory`). 조건에 따라 전략이 바뀌는 컨테이너를 열기 **전에** 읽기의 형판과 전략을 만드는 함수에 넘깁니다. 먼저 하지 않으면 추측이 틀린 조합마다 예외가 하나씩 늘어납니다. 실험은 [원칙 검토](../04-code-quality/records/inputs/step-01-reviews/principle-audit.md)의 지적 2입니다.

## 값을 잃는 배열의 계산식

[미룬 결함](KNOWN-DEFECTS.md)의 `formula-in-rows-of-a-list-that-loses-its-value`를 고칠 때 씁니다. 모델의 규칙과 원인은 [행이 생기는 규칙](records/inputs/row-law/report.md)의 원인 B이고, 원인을 가른 실험은 [ghost.patch](records/inputs/row-law/ghost.patch)입니다. 폼은 `tools/model-scenes/boundary-generators/row-law.mjs`가 만들며, 여는 2,263개 가운데 이 원인으로 틀리는 것이 188개입니다.

## 옛 엔진의 관찰을 기다리는 시험

`equationGraph.test.ts`의 다섯 시험은 `graphObservation.inspect`를 채우고 기다리지만, 제품에서 부르는 곳이 없습니다. 참조 구현을 지울 때 새 동작을 확인하는 것이 있는지 보고, 없으면 함께 지웁니다.
