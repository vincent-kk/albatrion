# 단계 기록

남은 작업이 쓰는 기록만 둡니다. 작업이 끝나면 그 기록을 지웁니다. 지운 기록은 커밋 `2d07bf00b`에서 볼 수 있습니다.

| 기록 | 남겨 둔 이유 |
| --- | --- |
| [FAILURE-TRIAGE.md](FAILURE-TRIAGE.md) · [failure-triage.tsv](failure-triage.tsv) | 이 단계가 맡은 실패 382행을 닫는 방법입니다. |
| [WORK-ITEM-COVERAGE.md](WORK-ITEM-COVERAGE.md) | 01~05 단계가 기능을 열기 전에 채울 테스트의 빈틈입니다. |
| [H2b-SPEED-BUILD.md](H2b-SPEED-BUILD.md) · [speed-summaries/](speed-summaries/) | 이후 측정과 비교할 속도 기준선입니다. |
| [H6-JUDGE.md](H6-JUDGE.md) · [H7-MODEL-REVIEW.md](H7-MODEL-REVIEW.md) | 만들어 두고 반영하지 않은 참조 인터프리터 수리의 근거와 모델에서 찾은 빈틈입니다. |
| [DEFECTS-REPORT.md](DEFECTS-REPORT.md) | 검수가 남은 `derived: undefined` 규칙의 근거입니다. |
| [REMOVED-TEST-SCENES.tsv](REMOVED-TEST-SCENES.tsv) | 지금의 엔진 시험이 지키지 않는 공개 동작 81가지의 장면입니다. 새 모델에 넣어 볼 입력입니다. |
| [removed.tsv](removed.tsv) · [changed-in-place.tsv](changed-in-place.tsv) | 지우거나 내용만 바꾼 파일의 목록입니다. |
| [VALUE-CONVERSION-DIFFERENCE.md](VALUE-CONVERSION-DIFFERENCE.md) · [BLUEPRINT-INPUT-DIFFERENCES.md](BLUEPRINT-INPUT-DIFFERENCES.md) | 어느 동작이 맞는지 정하지 않은 차이입니다. |
| [MODEL-QUESTIONS.md](MODEL-QUESTIONS.md) · [MODEL-QUESTIONS.lean](MODEL-QUESTIONS.lean) | 새 모델에 묻는 질문과 수정 요청, 그 장면을 모델에서 다시 실행하는 파일입니다. 답을 받아 결정 목록에 반영하면 지웁니다. |
| [ENGINE-DUPLICATES.md](ENGINE-DUPLICATES.md) | 합치거나 나누지 않은 엔진 코드와 그 이유입니다. |

이 단계의 실패 목록은 [기대 실패 목록](../../../../tools/step-engine/lists/failing-tests.tsv)에서 단계가 `00`인 행입니다.

## 고치지 않기로 한 한계

`hasCompleteExpressionReads`는 원본에서 물려받은 두 한계를 그대로 둡니다. `@?.5`처럼 문법에 맞지 않는 식을 완전하다고 판정하지만, 제품에서는 그 전에 컴파일이 실패합니다. `1_000 + @.a`와 템플릿 문자열처럼 유효한 식은 완전하지 않다고 판정합니다.
