# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리와, `..`이나 `.`이 들어간 식의 경로를 어떻게 읽을지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)
- 옛 엔진의 내부를 확인하던 테스트 29행을 어떻게 할지 정해야 합니다. [실패 382행의 분류](../steps/00-floor/records/FAILURE-TRIAGE.md)

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
