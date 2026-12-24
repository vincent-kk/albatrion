# 00단계 실패 382행의 분류

단계가 `00`이던 382행을 닫는 방법으로 나눈 기록입니다. 지금 `00`인 행과 닫는 순서는 [남은 일](../README.md#3-시험을-새-계산에-맞추기)에 있습니다. 행마다의 판정은 [failure-triage.tsv](failure-triage.tsv)에 있습니다. 제품 코드, 테스트와 기대 실패 목록은 바꾸지 않았습니다.

## 결과

| 판정 | 행 | 닫는 방법 |
| --- | ---: | --- |
| `FIXTURE` | 173 | 공용 픽스처가 읽는 옛 내부를 새 엔진의 값으로 바꿉니다. 기대값은 고치지 않습니다. |
| `TRIM` | 62 | 사라진 속성을 확인하는 줄을 빼고 나머지 단언을 유지합니다. |
| `LISTING` | 54 | "비활성 목록의 단위" 결정에 맞게 기대값을 고칩니다. |
| `ARRAY-LENGTH` | 48 | "배열 길이" 결정에 맞게 기대값을 고칩니다. |
| `WORK-COUNT` | 17 | 옛 엔진의 내부 계수를 읽습니다. 새 엔진에서 무엇을 셀지 정해야 합니다. |
| `V1-SCHEDULER` | 9 | 옛 엔진의 스케줄러나 계산 그래프와 비교합니다. 비교 대상이 없습니다. |
| `REFUSED-02`, `REFUSED-03` | 8 | 비교 도구를 고치면 지원하지 않는 기능의 거부가 드러납니다. 6행은 02단계, 2행은 03단계로 옮깁니다. |
| `REPIN` | 4 | 스냅샷에서 옛 내부 항목 `latent`를 빼고 다시 고정합니다. |
| `FIXTURE-REPAIR` | 3 | 비교 픽스처의 결함을 고칩니다. |
| `STRUCTURE` | 3 | 아래 [구조 검사](#구조-검사)를 봅니다. |
| `MODEL-CONFLICT` | 1 | 숨은 주소에 직접 쓰는 장면이라 공개 API로 옮길 수 없고, 새 모델의 결정과도 어긋납니다. |

## 픽스처를 바꾸는 방법

| 옛 읽기 | 새 엔진의 값 |
| --- | --- |
| `__itemKey__`, `__nextItemKey__` | `bindLifetimeRecord`가 배열 항목을 만들 때 배열마다 0부터 매긴 번호입니다. 스냅샷까지 맞으려면 항목이 생기는 순간에 매겨야 합니다. |
| 숨은 값의 종류별 저장소(`readRetainedSlotSource`) | 공개 목록 `__inactiveValues__`에서 주소를 포함하는 항목을 찾아 그 안의 값을 읽습니다. |
| 기본값 표식(`readEngineCheckpoint`) | 계산 상태의 `markedAt`이 0 이상인지 읽습니다. |
| 계산식이 읽은 입력(`readFormState`의 `memory`) | 계산 상태의 `key`입니다. |
| 만든 뒤에 지운 검증기 | 검증기 없이 폼을 만듭니다. 새 엔진은 폼을 만들 때 검증기를 정합니다. |

배열 테스트의 고정 스냅샷은 길이와 해시만 남아 있어 무엇이 다른지 보이지 않습니다. 태그 `archive/settlement-engine-step-model`의 옛 엔진에서 원본 값을 뽑아 필드별로 비교했습니다. 기록 56개 중 52개가 같았고, 나머지 4개는 `latent`만 달랐습니다.

## 새 모델에 걸리는 행

새 모델의 결정은 `wave-recurrence-model` 저장소의 [정한 것](../../../../../../../../wave-recurrence-model/docs/DECISIONS-ko_kr.md)에 있습니다. `new model` 열은 장면에 아래 내용이 들어 있다는 뜻이며, 기대값이 반드시 바뀐다는 뜻은 아닙니다.

| 표시 | 새 모델의 상태 |
| --- | --- |
| `inactiveValue` | 없애기로 정했습니다. |
| `hidden write` | 계속 숨어 있는 필드에 쓴 값은 남기지 않기로 정했습니다. 지금 엔진과 테스트는 남깁니다. |
| `whole array write` | 배열 전체를 쓰면 번호가 아니라 항목 자체로 잇기로 정했습니다. |
| `unsetOnInactive` | 아직 정의에 넣지 않은 조각입니다. |

기대값을 고치는 102행 가운데 67행이 앞의 두 표시나 `unsetOnInactive`에 걸립니다. `ARRAY-LENGTH`는 48행 전부, `LISTING`은 19행입니다. 걸리지 않는 `LISTING` 35행은 표시 단위만 바뀝니다.

`FIXTURE`와 `TRIM`은 기대값을 바꾸지 않고 지금 엔진의 동작을 지키는 테스트로 되살립니다. 새 모델에서 그 동작이 바뀌면 되살린 테스트의 기대값도 달라지므로, 표시가 있는 `FIXTURE` 36행과 `TRIM` 2행부터 모델의 결정과 대조합니다.

## 구조 검사

세 건은 옛 경로만의 문제가 아닙니다.

- `recordProjections.test.ts`는 경로만 고치면 됩니다. 새 위치의 코드에서 금지한 읽기는 `collectOutcome.ts`와 `isSameReading.ts`의 `.extras` 두 곳이며, 레코드가 아니라 계산기의 `Reading`을 읽는 것이라 검사 식을 좁혀야 합니다.
- `importModel.test.ts`는 한도 상수의 위치와 이름을 고쳐야 합니다. 그래도 `CHAIN_LIMIT`, `VOLUME_LIMIT`, `FEEDBACK_LIMIT`, `INDEX_LIMIT`가 남으므로 검사가 허용할 선언을 정해야 합니다.
- `pointerIsolation.test.ts`는 포인터 해석을 `helpers/jsonPointer` 밖에서 하는 제품 코드 29곳을 지적합니다. 제품 코드를 옮기거나 규칙을 바꿔야 닫힙니다.

## 확인한 방법과 한계

`basis` 열의 뜻은 다음과 같습니다.

- `run`: `unit`에서 실행했습니다. `FIXTURE`와 `TRIM`은 로드할 때만 픽스처나 단언을 바꿔 끼워 통과를 확인했습니다. `LISTING`과 `ARRAY-LENGTH`는 지금의 실패 값을 다시 얻은 것이며, 기대값을 고친 뒤의 통과는 확인하지 않았습니다.
- `read`: 코드와 실패 내용을 읽고 정했습니다.
- `same test as unit`: 같은 테스트의 `unit` 결과를 따랐습니다.

`WORK-COUNT`와 `V1-SCHEDULER`가 지키던 동작을 다른 테스트가 이미 지키는지는 확인하지 않았습니다.
