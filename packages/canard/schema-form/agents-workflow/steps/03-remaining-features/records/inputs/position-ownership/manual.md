# 손계산과 모델 답안 비교

[answers.jsonl](answers.jsonl)의 줄 번호는 1부터 시작합니다. 각 실험 바로 다음 줄은 같은 스키마와 명령으로 시작하는 `prior-live` 대조군입니다. 표에서 ∅는 출력 키가 없음을 뜻합니다. `null`은 키가 있고 값이 null인 경우입니다. 판독 결과 `own`에 키가 있고 값이 `"~"`이면 활성 필드의 값이 비어 있습니다.

## 두 가정을 따로 계산하는 방법

Y는 직전 배치, F는 첫 판독 배치, X는 처음 결정한 배치입니다. L은 실제 자식, R은 예약 키·슬롯입니다.

**가정 A**는 이전 예약 R(Y)만 R(F)로 대체합니다. **가정 B**는 첫 명령에서 Y 자체를 F로 대체합니다. B는 이전에 살았던 자식의 마지막 쓰기 권리까지 F에서 얻습니다. 입력 원본과 부모의 추가 값은 두 가정 모두 그대로 둡니다.

첫 줄의 `fragment-leaves/merge/null/direct/numeric/first-only`를 계산하면 다음과 같습니다.

1. `show=1, mode=1, box=null`입니다. box는 null을 허용합니다. 선택된 조각에는 token 선언이 있지만 실제 자식은 없습니다. 따라서 L(Y)=0, R(Y)=1입니다.
2. 한 번에 `mode=0, show=1, box={pin:1,token:7}`을 보냅니다. 이전 조각의 무조건 자식이므로 F에 token이 생깁니다. L(F)=1, R(F)=1입니다. X에서는 box가 남고 조각만 빠집니다. L(X)=0, R(X)=0입니다.
3. `Transition.firstKeys`에 따라 부모가 처음 객체를 받으면 L(Y) ∨ R(X) = 0 ∨ 0 = 0입니다. A에서도 0입니다. 그래서 7은 부모의 추가 키로 보입니다. `ObjectEdit.read_layer`에서 옛 자식과 새 자식이 모두 없으므로 필드에 7을 기록하지 않습니다.
4. B는 1 ∨ 0 = 1입니다. 부모의 추가 키에서 7이 빠집니다. `Lifecycle.update`는 이전 자식이 살아 있었다고 보고 7을 마지막 원본으로 저장합니다.
5. `mode=1`을 보내면 실제 모델에서 새 필드가 같은 이름의 추가 키를 가리고 빈 값으로 열립니다. 출력은 `{pin:1}`입니다. B에서는 저장했던 7을 읽어 `{pin:1,token:7}`입니다. 2행의 대조군은 처음부터 `box={pin:0,token:31}`입니다. 기존 필드에 7을 썼으므로 B의 결과와 같습니다.

## 12개 입력에서 계산한 키 값

각 행의 왼쪽 번호는 `fragment-leaves/<이름>/first-only`입니다. 오른쪽 번호는 같은 입력에서 `show=0`까지 함께 보낸 `owner-leaves/<이름>/first-only`입니다. `nested`는 `/shelf/box/token`, 그 밖의 경우는 `/box/token`을 봅니다. `position`은 mode 대신 `switches[0]`을 1→0→1로 바꿉니다. `root-fragment`는 루트의 조각이 box에 token을 제공합니다.

| 줄 번호 | 이름 | 조각만 닫힘, A와 모델의 첫 입력 → 복귀 | 조각만 닫힘, B의 첫 입력 → 복귀 | 부모도 닫힘, A와 모델의 부모 복귀 → 자식 복귀 |
|---|---|---|---|---|
| 1 / 385 | `merge/null/direct/numeric` | 7 → ∅ | ∅ → 7 | ∅ → 7 |
| 15 / 399 | `merge/null/nested/converted` | `"8"` → ∅ | ∅ → 8 | ∅ → 8 |
| 29 / 413 | `merge/null/root-fragment/nullable` | null → ∅ | ∅ → null | ∅ → null |
| 43 / 427 | `merge/null/position/record` | `{n:9}` → ∅ | ∅ → `{n:9}` | ∅ → `{n:9}` |
| 59 / 443 | `merge/number/direct/tuple` | `[{n:12},13]` → ∅ | ∅ → `[{n:12},13]` | ∅ → `[{n:12},13]` |
| 99 / 483 | `merge/string/direct/converted` | `"8"` → ∅ | ∅ → 8 | ∅ → 8 |
| 151 / 535 | `merge/array/direct/record` | `{n:9}` → ∅ | ∅ → `{n:9}` | ∅ → `{n:9}` |
| 197 / 581 | `overwrite/null/direct/nullable` | null → ∅ | ∅ → null | ∅ → null |
| 213 / 597 | `overwrite/null/nested/sequence` | `[10,11]` → ∅ | ∅ → `[10,11]` | ∅ → `[10,11]` |
| 267 / 651 | `overwrite/number/root-fragment/converted` | `"8"` → ∅ | ∅ → 8 | ∅ → 8 |
| 327 / 711 | `overwrite/string/position/converted` | `"8"` → ∅ | ∅ → 8 | ∅ → 8 |
| 349 / 733 | `overwrite/array/nested/numeric` | 7 → ∅ | ∅ → 7 | ∅ → 7 |

오른쪽 12건에서 부모 자체가 떠나는 순간에는 box 전체가 출력에서 빠집니다. `NestedEdit.receiving`이 Y를 택하므로 L(Y) ∨ R(Y) = 0 ∨ 1 = 1입니다. F로 예약을 구해도 1입니다. 따라서 부모만 열면 pin만 보이고, 조각까지 열면 token이 복원됩니다. 문자열 `"8"`을 추가 키로 읽으면 문자열 그대로입니다. 숫자 필드의 원본으로 읽으면 8입니다. 객체와 배열은 부모의 추가 값으로 남아도 내부 키가 저절로 새 필드의 원본이 되지 않습니다.

## 행 이동과 교체를 따로 계산한 다섯 경우

다음 사례는 모두 `rows/<명령>/direct/null/typed/first-only`입니다. 처음 1번 행의 part는 null이라 token 자식은 없지만 그 키는 예약돼 있습니다. 원본 `"7"`은 숫자 필드에서 7이 됩니다. 1번의 token이 F에만 잠시 생깁니다. 다음은 A와 모델에서 일치하는 값입니다.

| 줄 | 첫 명령과 목적지의 출처 | 첫 입력 | 복귀 입력 |
|---|---|---|---|
| 769 | `insert`가 0번을 1번으로 옮깁니다. 종전 1번은 미선언 2번에 공개됩니다. | 1번은 빈 자리, 2번의 part는 null | 1번 token은 7 |
| 833 | `remove`가 items의 2번을 prefixItems의 1번으로 옮깁니다. | 1번은 빈 자리, 0번의 part는 null | 1번 token은 7 |
| 897 | `set`은 길이 2를 유지하고 두 행을 교체합니다. | 0번 token은 30, 1번은 빈 자리 | 새 1번 token은 7 |
| 961 | `merge`가 두 행을 교체하면서 배열을 닫습니다. | rack이 빠집니다. | 새 1번 token은 7 |
| 1025 | `overwrite`도 두 행을 교체하면서 배열을 닫습니다. | rack이 빠집니다. | 새 1번 token은 7 |

이동한 64쌍은 목적지 이외의 위치에 옛 1번의 값이 남습니다. 그래서 복원된 목적지와 나머지 출력을 따로 비교했습니다. [rows.observations.jsonl](rows.observations.jsonl)에 두 결과가 있습니다.

## 실행으로 대조한 범위

[Hypothesis.lean](Hypothesis.lean)은 B를 구체화한 실험입니다. 첫 객체 명령 직전에 상태의 선언표만 F로 바꾼 뒤 같은 함수를 호출합니다. 재확장 시 추가 주소가 없고 첫 X가 같은지 검사합니다. 후속 명령은 정상 처리합니다. 조각만 닫힌 192건에서 B의 두 출력 모두 해당 실험의 모델 답안과 달랐고, 각각의 대조군과는 두 입력 후의 `own`과 `output` 전체가 일치했습니다. 이 비교 결과는 [hypothesis.jsonl](hypothesis.jsonl)에 분리했습니다. [AllHypotheses.lean](AllHypotheses.lean)으로 부모까지 떠난 192건과 행 이동·교체 160건에도 B를 적용했습니다. 이 352건에서는 첫 X와 첫 입력 이후의 모든 필드·출력이 원래 모델과 같았습니다. [별도 기록](owners.hypothesis.jsonl)에 각 결과가 있습니다. 모델 답안은 원래 상태에서 얻었으며 프로토타입은 실행하지 않았습니다.
