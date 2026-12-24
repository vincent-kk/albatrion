# 엔진 재구축 작업 안내

이 브랜치는 00단계 적용 후 새 엔진 하나로 동작합니다. 기존 단계 모델 계산부와 옛 실행 경로의 컴파일러 두 개, 옛 엔진으로 넘기는 판정, 임시 병용 코드와 중복 구현을 제거합니다. 지원하지 않는 폼은 이름이 있는 거부로 실패하고, 각 단계가 맡은 실패 테스트를 통과시킵니다. 계산 결과의 기준은 [Lean 모델](../models/README.md)입니다. [Vincent의 결정](behavior/DECISIONS.md) · [브랜치 적용 단계](steps/00-floor/README.md)

## 현재 상태

1. 작업 가지는 `1.0.0/step-wave-model`입니다. 00단계의 작업을 담은 풀 리퀘스트 765(`2d07bf00b`)까지 합쳐진 `1.0.0/step-engine`에서 갈라졌습니다.
2. 첫 번째 버전은 재구축 전 엔진이며 태그는 `archive/settlement-engine-before-rebuild`입니다.
3. 두 번째 버전은 단계 모델 원본이며 태그는 `archive/settlement-engine-step-model`입니다.
4. 세 번째 버전은 이 브랜치에서 개선 중인 엔진입니다. `1.0.0/step-engine`에서 `1.0.0-beta`로 통합하는 풀 리퀘스트는 716 하나입니다.
5. 이전 버전 비교는 두 태그를 별도 환경에서 빌드하여 수행합니다.
6. 단계마다 맡은 일과 지금 어느 단계인지는 [단계표](steps/README.md)에 있습니다. [Lean 모델](../models/README.md)이 계산 결과의 기준이며, 엔진을 모델에 맞추는 작업의 규격은 [파동 엔진 규격](steps/00-floor/WAVE-ENGINE.md)에 있습니다.

### 전반부의 마지막 기록

아래 수치는 조건 전반부를 마칠 때의 기록이며 지금의 측정값이 아닙니다.

1. 전반부 기록에서는 참조 로그 5개가 일치합니다. 장면 2,146개와 관측 지점 7,512개를 지원했고 차이는 0개입니다.
2. 전반부 실행은 테스트 11,242개 중 새 엔진에서만 실패한 테스트 377개와 미분류 0개를 기록합니다. 상시 46개 중 46개와 통과표 13행을 통과했습니다.
3. 전반부에서 끝내지 못한 항목은 배열 86/97, 거리 48, 배열 도입 전보다 1.10을 넘는 시간 항목 18개 중 15개입니다.
4. 중간 사본의 다섯 생성기에서 시드 1–96까지 새 차이는 0이었습니다. 최종 사본의 경계 검사는 1–32까지 실행했으며 전수 검사는 남았습니다.
5. 전반부 마지막 집계에서 지원하지 않은 장면은 terminal 400개, 조건부 주입 11개, 조건부 재귀 참조 4개입니다. Vincent가 별도의 코드 품질 작업을 맡습니다.

[전반부 기록](records/README.md) · 인계 원본

## 읽는 순서

먼저 [단계표](steps/README.md)에서 맡은 단계를 고릅니다. 해당 문서에서 목표, 범위, 남은 일, 입력과 실패 테스트 목록을 읽습니다. [목표](goals/GOAL.md), [원칙](goals/PRINCIPLES.md), [작업 규칙](method/WORKING-RULES.md)과 해당 [결정](behavior/DECISIONS.md)을 확인합니다. 새 단언을 정하기 전에는 [열린 장면](behavior/OPEN-QUESTIONS.md)을 읽습니다. 단계 기록에서 기준을 정한 뒤 [도구](tools/README.md), [자료 위치](tools/LOCATIONS.md), [지표](goals/INDICATORS.md)를 연결해 다음 작업 지시서에 남깁니다.

## 문서 목록

| 문서 | 용도 |
| --- | --- |
| [INDEX.md](INDEX.md) | 현재 상태와 문서의 읽는 순서를 확인합니다. |
| [goals/GOAL.md](goals/GOAL.md) | 보장할 동작과 종료 조건을 확인합니다. |
| [goals/PRINCIPLES.md](goals/PRINCIPLES.md) | 엔진, 최적화와 작업의 원칙을 확인합니다. |
| [goals/INDICATORS.md](goals/INDICATORS.md) | 기준 수치, 산출 도구와 중단 조건을 확인합니다. |
| [behavior/DECISIONS.md](behavior/DECISIONS.md) | 확정된 동작과 새 엔진 단독 실행 결정을 확인합니다. |
| [behavior/OPEN-QUESTIONS.md](behavior/OPEN-QUESTIONS.md) | 아직 정하지 않은 질문과 태그 비교의 근거를 확인합니다. |
| [behavior/CHANGES-FOR-CONSUMERS.md](behavior/CHANGES-FOR-CONSUMERS.md) | 소비자 변경 기록과 모델 보완 사항을 확인합니다. |
| [method/WORKING-RULES.md](method/WORKING-RULES.md) | 작업을 정의하고 검증하는 방법을 확인합니다. |
| [method/DELEGATION.md](method/DELEGATION.md) | 작업 지시서와 결과 확인 절차를 확인합니다. |
| [method/TALKING-TO-VINCENT.md](method/TALKING-TO-VINCENT.md) | 결과를 보고하고 결정을 요청할 때 사용합니다. |
| [tools/README.md](tools/README.md) | 검사 명령, 기록된 시간과 한계를 확인합니다. |
| [tools/LOCATIONS.md](tools/LOCATIONS.md) | 패키지 도구 트리와 태그 기준 자료 설정을 확인합니다. |
| [steps/README.md](steps/README.md) | 작업 순서와 단계별 기록 원칙을 확인합니다. |
| [00 바닥 다지기](steps/00-floor/README.md) | 계산의 교체와, 시험을 새 계산에 맞추는 남은 일입니다. |
| [00 기록](steps/00-floor/records/README.md) | 남은 작업이 쓰는 기록과 남겨 둔 이유입니다. |
| [00 파동 엔진 규격](steps/00-floor/WAVE-ENGINE.md) | 00~03에 함께 적용하는 규격과 평가 기준, 정답표를 뽑는 방법을 확인합니다. |
| [00 엔진 폴더 배치](steps/00-floor/ENGINE-LAYOUT.md) | 확정된 엔진 폴더 구조, 함수별 구분법과 적용 순서를 확인합니다. |
| [01 조건 후반부](steps/01-gates-second-half/README.md) | 식의 읽기를 통일하고 조건만으로 거부하는 폼을 엽니다. |
| [01 기록](steps/01-gates-second-half/records/README.md) · [입력](steps/01-gates-second-half/records/inputs/) | 조건 후반부 분할, 거부 조사와 순환을 확인합니다. |
| [02 조건부 주입과 재귀](steps/02-gates-with-injection-and-recursion/README.md) | 네 컴파일 경로를 하나로 합쳐 조건, 주입과 재귀가 함께 있는 폼을 엽니다. |
| [02 기록](steps/02-gates-with-injection-and-recursion/records/README.md) · [입력](steps/02-gates-with-injection-and-recursion/records/inputs/) | 지원 판정 조합표, 모드 조사를 확인합니다. |
| [03 나머지 기능](steps/03-remaining-features/README.md) | 나머지 거부를 열고, 미룬 결함을 고치고, 참조 구현을 지웁니다. |
| [03 기록](steps/03-remaining-features/records/README.md) · [입력](steps/03-remaining-features/records/inputs/) | 나머지 기능과 가상 그룹의 증거를 확인합니다. |
| [04 코드 품질](steps/04-code-quality/README.md) | Vincent의 별도 작업에 필요한 완료 기준을 확인합니다. |
| [04 기록](steps/04-code-quality/records/README.md) · [입력](steps/04-code-quality/records/inputs/) | 분기, 필드와 구조 검토 자료를 확인합니다. |
| [05 속도](steps/05-speed/README.md) | 증가율, 고정 비용, 실행 시간과 메모리를 확인합니다. |
| [05 기록](steps/05-speed/records/README.md) · [입력](steps/05-speed/records/inputs/) | 명령어, 경과 시간, 복사, 일반 로드와 최종 통과표를 확인합니다. |
| [06 통합](steps/06-landing/README.md) | 전체 브랜치를 검증하고 풀 리퀘스트 716으로 통합합니다. |
| [06 기록](steps/06-landing/records/README.md) | 최종 브랜치 증거를 보관합니다. |
| [records/README.md](records/README.md) | 전반부 공용 보고서, 시간과 최종 통과표를 찾습니다. |
| [archive/](archive/) | 보존한 원본의 [정제 안내](archive/SANITIZED.md)를 읽습니다. |
