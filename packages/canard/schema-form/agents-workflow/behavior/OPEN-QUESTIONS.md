# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 루트 위로 올라가는 상대 경로를 어디서 멈출지 정해야 합니다. 숫자 필드 `a`와 `shown`이 있는 객체에서 `shown`의 기본값은 7, `active`는 `../../a === 1`이고 초기값은 `{"a":1}`입니다. 모델은 경로에 값이 없어 `{"a":1}`을, 제품은 루트에서 멈춰 `{"a":1,"shown":7}`을 출력합니다.
- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리를 선언한 것으로 볼지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
