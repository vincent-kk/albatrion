# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리를 선언한 것으로 볼지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)
- 계산식이 사다리처럼 이어진 폼에서 실행 횟수가 길이의 제곱으로 느는 것을 받아들일지 정해야 합니다. 계산식마다 앞의 둘을 읽으면 길이 64에서 1,088번, 256에서 16,640번 실행합니다. 모델의 파동 정의에서 나온 결과이므로 줄이려면 모델을 바꿔야 합니다. [바탕이 되는 방법](../steps/ALGORITHMS.md#바탕이-되는-방법)

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
