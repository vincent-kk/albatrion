# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 새 브랜치는 [Lean 모델](../../models/README.md)의 결과로 검증합니다.

어느 동작이 맞는지 정하지 않은 질문은 다음과 같습니다.

- 숫자 앞뒤의 특수 공백을 받을지 정해야 합니다. [값 변환 규칙의 차이](../steps/00-floor/records/VALUE-CONVERSION-DIFFERENCE.md)
- 빈칸이 있는 튜플의 자리를 선언한 것으로 볼지 정해야 합니다. [합치지 않은 청사진 함수 두 쌍](../steps/00-floor/records/BLUEPRINT-INPUT-DIFFERENCES.md)
- `default`가 `null`인 재귀 객체를 열 수 있게 할지 정해야 합니다. `node`가 `{"type":["object","null"],"default":null,"properties":{"v":…,"next":{"$ref":node}}}`일 때 `{}`로 열면 모델과 엔진 모두 정착하지 않습니다. 값이 없는 객체도 자식을 켜므로, 기본값이 들어오기 전에 끝없이 펼치기 때문입니다. 같은 스키마를 다섯 겹으로 펼쳐 적으면 `null`로 정착합니다. 재귀를 끝내려고 흔히 적을 만한 모양이어서 묻습니다.

정해진 질문은 [결정 목록](DECISIONS.md)의 "실패, 진단과 예산"에 장면과 함께 있습니다.
