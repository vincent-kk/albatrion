# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리를 선언한 것으로 볼지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)
- 빈 문자열로 적은 계산식(`derived: ''`)이 앞의 계산식을 끄는 선언인지 정해야 합니다. 지금은 조각에 적으면 끄고 `$ref` 옆에 적으면 남깁니다. 빈 문자열은 스키마를 JSON으로 옮겨도 남으므로 [`undefined`](DECISIONS.md#선언-노드-타입과-전략)와 달리 끄는 방법으로 쓸 수 있습니다.

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
