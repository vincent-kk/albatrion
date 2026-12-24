# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리와, `..`이나 `.`이 들어간 식의 경로를 어떻게 읽을지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)
- 설정의 키를 적고 값을 `undefined`로 둔 선언을 어떻게 볼지 정해야 합니다. 지금은 자리마다 다릅니다. `p`의 계산식이 `../s + 1`이고 뒤에 적용된 조각이 `derived: undefined`를 적으면 계산식이 꺼지지만, `$ref` 옆에 적으면 계산식이 남습니다. `default`는 두 자리에서 모두 꺼집니다. 스키마를 JSON으로 옮기면 그 키가 사라져 계산식과 기본값이 모두 남습니다. 모델은 `undefined`를 적은 선언을 받지 않습니다. 근거는 [결함 수리 보고](../steps/00-floor/records/DEFECTS-REPORT.md)의 B 항목입니다.

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
