# 파동 엔진 규격과 평가 기준

schema-form의 계산부를 [Lean 모델](../../../models/README.md)과 같은 결과를 내도록 바꾸는 작업의 규격입니다. 구현하는 사람과 결과를 평가하는 사람을 나눕니다.

동작의 정의는 여기에 다시 적지 않습니다. 정의는 Lean 모델에, 폼의 말로 옮긴 문장은 [결정 목록](../../behavior/DECISIONS.md)에 있습니다. 정하지 않은 결과는 [열린 질문](../../behavior/OPEN-QUESTIONS.md)에 있습니다.

## 판단의 순서

1. Lean 모델의 출력이 정답입니다. 지금 엔진, 옛 참조 인터프리터와 옛 테스트의 기대값은 정답이 아닙니다. 코드 주석의 `MODEL 345` 같은 인용은 지운 문서의 줄 번호이므로 따르지 않습니다.
2. 모델이 다루지 않는 동작은 결정 목록과 엔진 모듈의 `DETAIL.md`를 따릅니다. 어디에도 없으면 지금 동작을 유지하고 보고합니다.
3. 모델의 결과가 이상해 보이면 엔진에 예외를 넣지 않습니다. 스키마, 초기값, 입력 순서와 처음 갈리는 파동을 적어 멈추고 보고합니다.

## 지금과 달라지는 동작

[판정 장면](../../../tools/model-scenes/scenes.json) 83개를 새 모델과 3번 조각을 시작하기 전의 엔진(`d704dace6`)에서 실행했습니다. 34개는 같고 49개는 다릅니다. 뒤에 더한 7개는 3번 조각의 앞 단계까지 들어간 저장소의 엔진에서 실행했으며, 2개는 같고 5개는 다릅니다. 엔진이 거부하는 폼은 옛 참조 인터프리터로 비교했습니다. 아래에서 "지금"은 이 시점의 엔진을 뜻합니다.

| 달라지는 점 | 장면 |
| --- | --- |
| 주입이 파동을 시작할 때의 값을 읽고, 도중의 값에도 실행됩니다. | `inject-reads-wave-start`, `inject-on-intermediate` |
| 다시 나타난 계산 필드가 보관하던 값을 유지합니다. | `return-keeps-calculated`, `return-keeps-manual` |
| 새로 나타난 필드의 값을 그 입력이 정착할 때까지 보호합니다. | `entry-default-over-derived`, `entry-default-over-inject`, `entry-input-over-inject`, `late-entry-default-over-inject`, `push-calculated` |
| 덮어쓰기가 계산식을 다시 실행시키지 않습니다. | `overwrite-omits-calculated`, `overwrite-supplies-calculated` |
| 배열 전체를 교체하면 모든 항목이 새 항목입니다. | `array-replace-default`, `array-replace-calculated` |
| 계속 꺼져 있는 필드에는 병합도 주입도 반영되지 않습니다. | `hidden-merge`, `hidden-merge-nested`, `frozen-merge`, `hidden-inject`, `frozen-inject`, `hidden-inject-through-parent`, `hidden-inject-then-open`, `array-hidden-while-written` |
| 적용된 `active`가 모두 참이어야 보입니다. | `active-field-and-fragment`, `active-fragment-without-guard`, `active-in-excluded-fragment` |
| 한 필드에서 마지막 주입 하나만 실행하고, `undefined`는 대상을 지웁니다. | `last-inject-only`, `inject-undefined-clears` |
| 주입이 배열의 길이를 늘리지 않습니다. | `inject-beyond-length` |
| 타입이 바뀌어도 같은 필드이며 기본값을 다시 채우지 않습니다. 원래 타입으로 돌아오면 원본을 다시 읽습니다. | `kind-switch` |
| 이미 보이는 필드에는 나중에 켜진 조각의 `default`를 채우지 않습니다. | `late-fragment-default` |
| 배열 항목의 빈 문자열을 그대로 냅니다. 지금은 `null`을 냅니다. | `omit-array-items`, `omit-item-by-reference`, `trim-values`, `trim-then-push` |
| 항목에 `omitEmpty: true`를 적으면 자리만 남습니다. 지금은 `null`, `{}`나 `[]`로 채웁니다. | `omit-item-explicit`, `omit-item-containers` |
| 값 없이 추가한 항목은 최종 허용 타입이 객체나 배열 하나일 때만 `{}`나 `[]`로 시작합니다. 나머지는 빈 자리입니다. | `push-string-item`, `push-nullable-item`, `push-union-item` |
| 값을 지운 행은 빈 자리로 남고, 이동해도 다시 채워지지 않습니다. | `insert-before-vacancy` |
| 출력에서 빠진 `""`에 `undefined`를 쓰면 값이 지워집니다. | `clear-empty-string` |
| 객체로 읽을 수 없는 행은 `{}`가 아니라 빈 자리입니다. 출력에서도 같습니다. | `mismatched-object-item` |
| 빈 자리인 행의 자식에 `undefined`를 쓰면 그 행이 `{}`가 됩니다. | `child-cleared-in-vacancy` |
| 값이 없는 객체와 배열의 입력 컴포넌트는 `undefined`를 받습니다. 지금은 `{}`와 `[]`를 받습니다. | `absent-containers` |
| `prefixItems`의 기본값은 배열에 이미 있는 자리에만 채웁니다. 지금은 없는 자리도 만듭니다. | `tuple-default-keeps-length` |
| 조건 없이 자신을 참조하는 객체 스키마는 구조 한도 오류로 거부합니다. 지금은 일부만 펼쳐 폼을 엽니다. | 장면으로 만들지 않았습니다. |
| 꺼진 필드에 병합한 값이 폼의 전체 값에 나오고, 필드가 켜지면 사라집니다. | 장면은 선언되지 않은 키를 읽지 않으므로 [정답표](../../../tools/model-scenes/answers.jsonl)의 전체 값으로 확인합니다. |
| 적용되지 않은 조각에만 있는 필드의 값은 그 조각이 켜져도 필드로 옮겨지지 않습니다. 배열 행에서도 같습니다. 지금은 옮겨집니다. | `row-edit-opens-fragment` |
| 첫 파동 뒤에 켜진 필드는 같은 입력이 그 주소에 선언되지 않은 키로 적은 값을 받지 않습니다. 지금은 받습니다. | `fragment-by-default-value`, `merge-before-calculated-gate`, `frozen-before-calculated-gate` |
| 한도를 넘긴 입력 전체를 버립니다. | `limit-exclusive-fields`, `limit-copy-cycle`, `limit-derived-growth`, `limit-inject-growth` |

부모와 자식의 기본값도 달라집니다. 지금은 부모의 기본값이 먼저이고 새 모델은 자식의 기본값이 먼저입니다. 예제 변환기가 내용이 있는 객체 기본값을 받지 않아 장면에 넣지 못했으며, 근거는 모델의 `Checks/Scenes/Integrated/ObjectDefaults.lean`입니다.

값이 없는 부모 안에서 나중에 켜진 자식의 기본값, 조각의 고정 순위, `$ref` 옆의 설정, 조건이 읽는 빈 문자열과 빈 객체, `push()`와 `push({})`로 추가한 객체 행, 새 행의 조각에만 있는 필드의 값(`new-row-fragment-value`, `nested-new-rows`)은 지금 동작과 같습니다. 이 부분은 바꾸지 않습니다.

## 바뀌는 코드

코드를 읽고 판단한 범위입니다. 세부 설계는 구현하는 사람이 정합니다.

| 위치 | 바뀌는 점 |
| --- | --- |
| `processes/compile` | 선언의 수집과 순위는 유지합니다. 없애는 설정의 선언과 경고를 뺍니다. |
| `calculate/processes/prepare` | 적용된 `active`를 논리곱으로 묶고, 필드마다 주입 하나를 고릅니다. 순환 성분의 순위는 새 계산에 필요한지 다시 판단합니다. |
| `calculate/processes/settle`의 `solve`, `react`, `commit` | 조건과 계산식을 끝까지 풀고 반응을 실행하는 구조를 파동으로 바꿉니다. 실패하면 직전 상태로 돌아갑니다. |
| `calculate/processes/settle`의 `operate`와 입력 설치 | 덮어쓰기, 배열 교체와 숨은 필드 쓰기의 규칙을 바꿉니다. |
| `calculate/structures/state`의 읽기 함수 | 생략된 배열 항목의 자리 표시값을 없애고, `omitEmpty`의 기본값을 데이터의 자리로 정합니다. |
| `__tests__/step-reference`와 `differential-probe` | 옛 규칙의 구현과 그 비교 도구입니다. 파동 엔진이 끝나면 지웁니다. |
| `__tests__/wave-reference` | Lean 정의를 옮긴 비교용 구현입니다. 새 기능을 더하지 않고, 파동 엔진이 끝나면 지웁니다. `prefixItems`의 선언된 자리와 그 밖의 자리 사이를 옮기는 입력과 [열린 질문](../../behavior/OPEN-QUESTIONS.md)의 처음 두 경우에서는 모델과 다르므로 정답표로 판정합니다. |

파동 한도와 구조 한도의 크기는 모델이 정하지 않으므로 다음과 같이 둡니다.

- **파동 한도는 1,024이고, 그 뒤로는 그때부터 바뀐 서로 다른 규칙과 필드의 수만큼만 더 갑니다.** 순환이 없는 폼은 한도에 걸리지 않아야 합니다. 파동이 k번 이어졌다면 앞의 변화가 뒤의 변화를 일으킨 사슬이 k개만큼 이어진 것이고, 순환이 없으면 그 사슬은 모두 다른 규칙과 필드로 이루어집니다. 그래서 바뀐 것의 수보다 많이 가면 순환으로 봅니다. 한도 뒤에 새로 생긴 행의 규칙과 필드는 스키마의 같은 선언이고 깊이가 같으면 하나로 셉니다. 행마다 따로 세면 행을 계속 늘리는 순환이 셀 것을 계속 만들어 구조 한도까지 가고, 아예 세지 않으면 긴 사슬의 끝에서 행을 만드는 순환 없는 폼이 실패합니다. 계산식이 이어진 사슬은 길이만큼 파동을 쓰는데, 길이 65인 사슬이 정착해야 한다는 시험(`settle.requirements-chain-lengths`)이 있으므로 64는 쓸 수 없습니다.
- **구조 한도는 살아 있는 필드 1,000,000개와 재귀 깊이 512입니다.** 한도에 닿을 때까지의 시간과 메모리를 재서, 한도보다 브라우저가 먼저 멈추면 낮춥니다.

모델은 속도를 고려하지 않았으므로 속도는 엔진에서 잡습니다. 매번 전체 트리를 다시 계산할 필요는 없습니다. 바뀐 경로만 계산하더라도 값, 요청의 순서, 실행 여부와 실패가 모델과 같아야 합니다.

## 작업 순서

이 규격은 00부터 03까지의 단계에 함께 적용합니다. 무엇을 어느 순서로 하는지는 [단계표](../README.md)와 각 단계의 안내 문서가 정합니다. 조각이 끝날 때마다 바꾼 파일을 나눠 보고하고, 평가를 기다리지 않고 같은 단계의 다음 조각을 시작합니다. 평가에서 [막는 결함](#평가-기준)이 나오면 하던 일보다 먼저 고치고, 나머지는 고칠 단계의 결함 목록(`KNOWN-DEFECTS.md`)에 적습니다. **하던 단계가 여는 폼의 결함은 그 단계의 목록에 적고, 그 단계를 닫기 전에 고칩니다.**

00에서 하는 순서는 다음과 같습니다. 1~3번은 끝났습니다.

1. **없애기로 한 설정을 뺍니다.** `disableAutomaticWrites`, `inactiveValue`, `unsetOnInactive`와 `node.onInactive`입니다.
2. **판정 도구를 만듭니다.** 판정 장면을 엔진에서 실행하는 검사와, Lean에서 옮긴 참조 인터프리터입니다. 무작위 폼의 정답은 컴파일한 모델이 뽑은 [정답표](../../../tools/model-scenes/answers.jsonl)로 판정합니다.
3. **계산을 파동으로 바꿉니다.**
4. **시험과 문서를 새 계산에 맞춥니다.** [00의 안내](README.md)에 있습니다.

## 평가 기준

평가하는 세션은 보고서의 문장이 아니라 실행 결과로 판단합니다. 결함은 다음 조각을 막는 것과 미루는 것으로 나눕니다. 드문 결함까지 모두 고친 뒤에 넘어가면 같은 코드를 다시 고치는 01~03이 늦어지고, 그때 비교도 다시 해야 하므로 이렇게 나눴습니다.

- **막는 결함**은 한 원인이 어느 폼 묶음에서든 엔진이 여는 폼 200개에 하나보다 많이 나오는 것입니다. 비정상 종료, 끝나지 않는 계산과, 실패한 입력을 되돌리지 못하는 것은 비율과 관계없이 막습니다. 전에 맞던 값이 틀리게 된 것과, 폼 크기에 비례하는 일을 새로 만든 것도 막습니다.
- **미루는 결함**은 그 밖의 값의 차이, 시험과 문서의 정리, 이름과 파일의 정리입니다. 값의 차이는 고칠 단계의 결함 목록에 적습니다. 다음 조각을 막지 않는다는 뜻이며, 하던 단계가 여는 폼의 결함은 그 단계를 닫기 전에 고칩니다. [03의 목록](../03-remaining-features/KNOWN-DEFECTS.md)은 참조 구현을 지우기 전에 비웁니다.

막는 결함이 없으면 그 조각을 본판의 작업 가지에 원인별로 커밋합니다. 조각은 자기가 연 폼에서 아래 기준을 지키고, 03을 닫을 때는 모든 폼에서 지켜져야 합니다.

시험 범위는 [TESTPOLICY.md](../../../../../../TESTPOLICY.md)를 따릅니다. 커밋마다 바뀐 곳의 시험과 폼의 비교만 실행합니다. 평가하는 세션은 바뀐 시험 파일과 아래의 비교를 직접 실행합니다. 모든 묶음은 단계를 닫고 PR을 올리기 전에 한 번 실행하고, 그 결과 파일을 기대 실패 목록과 대조합니다.

| 기준 | 통과 조건 |
| --- | --- |
| 장면 | 지원하는 장면의 자기 값, 공개값과 주입 요청의 순서가 `expected`와 같습니다. 거부한 장면은 이름으로 적고, 말없이 다른 값을 내는 장면은 0개입니다. |
| 실패한 입력 | `limit-*` 장면에서 값이 `keeps`와 같고, 이어지는 입력이 그 상태에서 시작합니다. |
| 무작위 비교 | 정답표의 모든 폼에서 살아 있는 필드, 자기 값과 전체 출력이 같습니다. 거부한 폼은 이유별로 적습니다. 작업 중에는 참조 인터프리터로 더 많은 폼을 비교할 수 있습니다. |
| 검사의 효력 | 엔진의 규칙 하나를 일부러 깨면 검사가 실패합니다. 깬 규칙과 실패한 검사를 적습니다. |
| 테스트 | 기대 실패 목록과 양쪽 방향으로 차이가 없습니다. 기대값을 바꾼 테스트는 근거가 된 결정이나 장면을 적습니다. |
| 예외 | 특정 장면이나 폼 모양에서만 켜지거나 꺼지는 처리가 없습니다. |
| 늘어나는 일 | 조각마다 `yarn bench:growth`가 통과합니다. 새로 나온 함수는 고칩니다. 목록에 더하는 것은 이름만 바뀌었거나 그 일이 꼭 필요할 때이며, 이유를 보고합니다. 거부하던 모양을 열면 그 모양의 시나리오를 더합니다. 크기는 64와 256으로 시작하고, [더 크게 재는 경우](../../tools/README.md#call-counts)에만 키웁니다. |
| 시간 | [05](../05-speed/README.md)에서 [속도 기준선](records/H2b-SPEED-BUILD.md)과 같은 방법으로 재구축 전 엔진(태그 `archive/settlement-engine-before-rebuild`)과 비교합니다. 그전의 조각에서는 통과 조건으로 쓰지 않습니다. 값이 바뀌어 비교할 수 없는 항목은 이유를 적습니다. 어느 단계든 시간은 번갈아 실행한 [비율](../ALGORITHMS.md#확인하는-방법)로 적습니다. |
| 코드 | 린트, 타입 검사와 `build`를 통과합니다. 쓰이지 않게 된 옛 계산 코드가 남지 않습니다. |
| 보고 | 실행한 것, 읽은 것과 추정한 것을 구분하고 확인하지 않은 것을 적습니다. |

## 판정 장면을 다시 뽑는 방법

[Scenes.lean](../../../tools/model-scenes/Scenes.lean)이 원본이고 `scenes.json`의 `expected`는 그 출력입니다. 모델이 바뀌면 다음 명령으로 다시 실행하고 `expected`를 맞춥니다.

```sh
cd packages/canard/schema-form/models
lake build Checks.Blueprint.Contract.Scenario Checks.Blueprint.Contract.Services
lake env lean -M8192 -T400000 ../tools/model-scenes/Scenes.lean
```

- `own`은 입력란이 읽는 자기 값이고 `public`은 공개값입니다. 입력마다 정착한 뒤의 값을 `watch` 순서로 적습니다.
- `off`는 필드가 꺼져 있음, `undefined`는 읽히는 값이 없음, `object`와 `length=2`는 객체와 길이가 2인 배열을 뜻합니다.
- `waves`는 파동마다의 자기 값과 요청입니다. 엔진이 파동을 그대로 밟지 않더라도 처음 갈리는 곳을 찾는 데 씁니다.
- `error`가 있는 장면은 파동 한도 6에서 정착하지 않은 것입니다. `keeps`는 유지해야 하는 직전 상태입니다.
- 모델의 예제 변환기는 자연수만 다루고, 계산식과 주입은 숫자와 값 없음만 관측합니다. 문자열을 읽는 계산식, 내용이 있는 객체와 배열 기본값, 가상 그룹의 세부 동작과 문맥(`@`)은 장면으로 확인하지 않았습니다.

## 정답표를 다시 뽑는 방법

[answers.jsonl](../../../tools/model-scenes/answers.jsonl)은 이름 있는 폼 122개, 무작위 폼 5,800개와 모델의 답입니다. 모델이나 폼이 바뀔 때만 다시 뽑습니다. 시험은 이 파일만 읽으므로 Lean이 없어도 됩니다.

```sh
cd packages/canard/schema-form
node tools/model-scenes/answers.mjs
```

- [model-worker.mjs](../../../tools/model-scenes/model-worker.mjs)가 정답 생성과 축소에 쓰는 [Answers.lean](../../../tools/model-scenes/Answers.lean)을 빌드하고 실행합니다. 어댑터가 JSON 입력과 출력, 값 변환, 식 구문과 자바스크립트의 속성 읽기, 주입과 컨텍스트를 맡습니다. 정착 규칙은 `models/`가 정합니다.
- [named-forms.mjs](../../../tools/model-scenes/named-forms.mjs)는 정한 규칙을 손으로 적은 폼입니다. 장면이 읽지 않거나 무작위 폼이 잘 닿지 않는 선언되지 않은 키, 값을 가지고 들어온 행, `discriminator`의 키를 다루며, 표의 맨 앞에 이름으로 들어갑니다.
- `reads`의 첫 항목은 초기화한 뒤, 나머지는 `steps`의 입력마다 정착한 뒤의 값입니다. `own`은 살아 있는 필드의 자기 값이고 `output`은 선언되지 않은 키까지 포함한 폼의 전체 출력입니다.
- `own`에서 객체는 `{}`, 길이가 2인 배열은 `[2]`로 적습니다. `"~"`는 읽히는 값이 없거나 배열의 자리가 비어 있음을 뜻합니다.
- 조건은 경로와 리터럴의 `===`, `!==` 비교, `(../rows).length`와 자연수의 `===`, `!==`, `>` 비교, `(../name).includes('x')`, `(../o)[../k]`와 `(@).on`, `@.on`의 리터럴 비교를 받습니다. `typeof ../u === 'string'`처럼 값의 타입을 묻는 비교와 `(../o).a === 1`처럼 읽은 값의 속성을 묻는 비교도 받으며, 둘 다 `===`와 `!==`만 씁니다. `typeof`는 자바스크립트처럼 값이 없으면 `'undefined'`, `null`, 객체와 배열이면 `'object'`이고, 없는 값이나 `null`의 속성을 읽으면 던집니다. ` && `로 이을 수 있습니다. 메서드 이름을 경로의 일부로 읽지 않도록 `includes` 앞 경로도 괄호로 감쌉니다. 실행 중 던지는 조건은 거짓이고 지원하지 않는 구문은 오류입니다.
- `length`, `includes`와 동적 조회는 타입을 확인할 수 있는 선언에서만 받습니다. `length`는 배열과 문자열, `includes`는 문자열, 동적 조회는 객체와 문자열 키에 한정하고, `null`을 함께 받는 타입과 조각이나 `$ref`가 선언하는 자리는 아직 거부합니다. 숫자로만 된 키와 `Object.prototype`에 있는 이름은 각각 배열 위치와 상속 속성으로 해석될 수 있어 거부합니다. `(../o).a`의 `a` 자리에 `at`이나 `values`처럼 문자열이나 배열에 원래 있는 속성의 이름을 적는 조건도 거부합니다. 읽은 값이 객체가 아닐 때 데이터에 없는 메서드를 읽기 때문입니다. `typeof`는 `'undefined'`, `'object'`, `'string'`, `'number'`, `'boolean'`과만 비교하므로, 잘못 적은 이름은 거짓이 아니라 오류가 됩니다. `options.terminal`이 있는 조상 아래의 값과 주입이 쓰는 키는 확인하지 못해 틀린 답을 낼 수 있으므로, 02와 03에서 그런 폼을 묶음에 더할 때 먼저 막습니다. 문자열 `"~"`는 빈자리 표기와 구별할 수 없어 입력으로 받지 않습니다.
- 폼의 `context`는 초기 컨텍스트이고 `{"context":{"on":true}}` 입력은 컨텍스트 전체를 교체합니다. 모델에는 컨텍스트가 없어 루트 객체의 미선언 키 `$modelContext`에 담고 출력에서 뺍니다. 폼 데이터와 선언에는 이 이름을 쓸 수 없습니다. 초기화나 입력 뒤 모델의 데이터 처리로 컨텍스트가 달라지면 오류로 보고합니다. `reset` 입력은 정답표에서 지원하지 않습니다.
- `inject`는 주입 함수를 데이터로 적은 것입니다. `when`이 관측한 값과 같은 첫 행의 `write`를 적용하며, `{"add":1}`은 관측한 값에 1을 더하고, `{"give":{...}}`는 적힌 객체나 배열을 쓰고, `{"clear":1}`은 대상을 지웁니다. 한 파동에 같은 대상을 두 번 쓰려면 `/p`와 `../p`처럼 경로를 다르게 적습니다. 처리기와 계산식은 필드의 값을 통째로 읽습니다. 글자와 `null`, 참·거짓도 숫자처럼 `when`에 적을 수 있지만, 빈 글자 `""`는 숫자가 아닌 모든 값을 뜻합니다. `{"seen":1}`은 관측한 값을 그대로 씁니다.
- 모델이 정착하지 않은 폼과 4초 안에 끝나지 않은 폼은 표에서 빼고, 뺀 수를 이유별로 출력합니다.
- 무작위 폼은 스물네 묶음입니다. `general` 1,000개는 기능을 고루 섞은 폼이라 거부하는 것이 남아 있는 동안 엔진이 여는 수가 적습니다. 그래서 엔진이 이미 여는 모양만 쓰는 [tags](../../../tools/model-scenes/tag-forms.mjs)(`discriminator`의 갈래), [kinds](../../../tools/model-scenes/kind-forms.mjs)(조각마다 타입이 다른 필드), [rows](../../../tools/model-scenes/row-forms.mjs)(행 안의 행과 `prefixItems`), [outputs](../../../tools/model-scenes/output-forms.mjs)(빈 값의 출력 설정과 그 출력을 읽는 조건), [types](../../../tools/model-scenes/type-forms.mjs)(타입 목록과 `null`을 받아들이는 객체와 배열), [lists](../../../tools/model-scenes/list-forms.mjs)(적용된 선언이 없는 자리를 가진 배열), [nests](../../../tools/model-scenes/nest-forms.mjs)(행 안의 객체와 배열을 조각이 선언하고 그 안에도 조각이 있는 폼), [rowTypes](../../../tools/model-scenes/row-type-forms.mjs)(함께 적용되지 않는 조각들이 같은 배열을 다른 항목 타입으로 선언하고, 조건이 읽는 값과 배열을 한 입력에 쓰는 폼), [conflicts](../../../tools/model-scenes/conflict-forms.mjs)(같은 필드를 공통 타입이 없게 선언한 조각들이 함께 적용되기도 하는 폼), [readings](../../../tools/model-scenes/reading-forms.mjs)(계산식과 조건이 선언되지 않은 이름, 꺼진 자리와 다른 타입 아래의 자리를 읽고 객체 필드에 `null`이나 숫자가 들어오는 폼), [arrivals](../../../tools/model-scenes/arrival-forms.mjs)(값이 없거나 `null`이나 다른 타입이던 자리에 꺼진 필드를 가진 객체가 들어오는 폼), [nullRows](../../../tools/model-scenes/null-row-forms.mjs)(`null`인 행을 가진 배열을 숨겼다가, 배열을 쓰면서 다시 켜는 폼), [recursions](../../../tools/model-scenes/recursive-forms.mjs)(자기를 담는 선언의 행과 객체를 넣고 빼고 바꾸는, 조건이 없는 폼), [listArrivals](../../../tools/model-scenes/list-arrival-forms.mjs)(다른 타입을 보이던 자리에 배열이 들어오거나 배열이 다른 타입으로 바뀌는 폼)를 200개씩 함께 적습니다. [injects](../../../tools/model-scenes/inject-forms.mjs)(조건이 걸린 필드, 조각과 행에 적은 주입과 숨은 대상에 쓰기) 200개는 아직 모두 거부하며, 조건이 있는 폼의 주입을 열 때 판정합니다. [terminals](../../../tools/model-scenes/terminal-forms.mjs)(객체, 배열과 행이 입력이나 계산식에 따라 브랜치와 터미널을 오가는 폼) 200개도 `options.terminal`을 열 때 판정합니다. [givenObjects](../../../tools/model-scenes/given-object-forms.mjs)(처리기나 계산식이 조건이 있는 객체를 통째로 주는 폼)와 [gatedRecursions](../../../tools/model-scenes/gated-recursion-forms.mjs)(`recursions`의 선언에 조건을 더한 폼) 200개씩은 대부분 거부하며, 02에서 조건을 주입, 재귀와 함께 열 때 판정합니다. 새 묶음은 `answers.mjs`의 끝에 더합니다. 무작위 폼의 입력을 멈추는 시험이 멈출 자리를 한 줄기의 난수로 뽑으므로, 중간에 넣으면 뒤의 모든 폼이 다른 자리에서 멈춥니다. 4초 제한에 걸리는 폼은 컴퓨터의 속도와 부하에 따라 달라지므로, 다시 뽑으면 `rows`와 `gatedRecursions`의 폼 몇 개가 바뀔 수 있습니다. 부하가 큰 컴퓨터에서는 답이 있는 폼도 제한에 걸리므로 다른 일이 없을 때 뽑습니다.
- 조건 후반부는 [conditions](../../../tools/model-scenes/condition-forms.mjs)(컨텍스트, 길이, 포함 여부, 동적 키와 복합 조건), [positions](../../../tools/model-scenes/position-forms.mjs)(행이 자기 배열의 자리를 읽거나 자리의 값이 배열의 선언을 정하는 폼), [enterings](../../../tools/model-scenes/entering-forms.mjs)(행과 함께 나타나는 기본값을 읽는 조건), [operands](../../../tools/model-scenes/operand-forms.mjs)(값의 타입이나 읽은 값의 속성을 비교하는 조건, 자기가 읽는 필드의 타입을 바꾸는 조각과 같은 조건을 가진 행), [layouts](../../../tools/model-scenes/layout-forms.mjs)(행이 다른 선언의 자리로 옮겨 가거나 행을 둘러싼 선언이 바뀌고, 필드가 받지 않는 키가 행과 함께 움직이는 폼)를 200개씩 적습니다. 모델은 루트 자신의 동적 `active`에는 답하지 않습니다.
- 더 많은 폼을 비교할 때는 `node tools/model-scenes/answers.mjs rows 3000 4 <저장소 밖의 파일>`처럼 묶음, 개수, 작업자 수와 파일을 줍니다. 앞의 폼은 이 표와 같습니다. 값이 바뀌는 단계를 평가에 넘기기 전에 바뀐 규칙이 닿는 묶음을 3,000개씩 비교하고, 남은 차이를 모두 정해진 항목이나 열린 질문으로 설명합니다. 표의 폼만으로는 천 번에 한 번 나오는 결함을 찾지 못합니다.
- 손으로 쓴 폼은 한 줄에 하나씩 JSON으로 적고 `node tools/model-scenes/answers.mjs --file <폼 파일> <정답 파일>`로 답을 받습니다. `schema`, `initial`, `steps`를 주며 `name`을 생략하면 줄 번호로 부릅니다. 모델이 입력 하나라도 받지 않으면 파일을 쓰지 않습니다.
- [boundary-answers/](../../../tools/model-scenes/boundary-answers/)는 설계자와 검토자가 규칙의 경계를 겨누어 쓴 폼과 모델의 답입니다. 출처마다 파일이 하나이고, 시험은 모두 `readBoundaryAnswers`로 읽습니다([modelAnswers.ts](../../../src/core/engine/__tests__/fixtures/modelAnswers.ts)). GitHub는 100MB가 넘는 파일을 받지 않고 이력은 고쳐 쓰지 않으므로, 그런 커밋이 하나라도 생기면 브랜치를 올릴 수 없습니다. 그래서 파일 하나는 20MB를 넘지 않습니다([boundaryTable.workload.test.ts](../../../src/core/engine/__tests__/boundaryTable.workload.test.ts)). 무작위 폼 24,000개가 놓친 결함을 이런 폼이 찾았으므로 [boundaryAnswers.workload.test.ts](../../../src/core/engine/__tests__/boundaryAnswers.workload.test.ts)가 모두 판정합니다. 한 조각의 설계나 검토에서 쓴 폼은 그 조각을 병합하기 전에 더합니다. 이름을 `<출처>/<폼 이름>`으로 적어 위의 `--file`로 답을 받고, 그 줄을 `<출처>.jsonl`의 끝에 붙입니다. 프로그램으로 그린 폼은 그 프로그램을 출처의 이름으로 [boundary-generators/](../../../tools/model-scenes/boundary-generators/)에 둡니다. 모델이 바뀌면 출처마다 그 파일을 폼 파일로 주어 다시 뽑습니다. 모델이 정착하지 않은 입력은 `discarded`에 번호로 적습니다(초기화가 0). 시험은 엔진이 바로 그 입력을 한도 오류로 버리고 값을 그대로 두는지 확인합니다. 초기화가 정착하지 않는 폼에는 `steps`를 적지 않습니다. 모델은 24파동까지 답하고, 넘으면 도구가 그 입력까지를 64파동으로 한 번 더 묻습니다. 그래도 정착하지 않아야 `discarded`에 적습니다. 64파동 안에 정착하거나 필드 60개의 구조 한도를 넘은 폼은 엔진이 정착할 수 있으므로 도구가 오류로 거절합니다. 그래도 엔진이 정착하는 입력이 남으면 표에 넣지 않고 보고합니다. 검증기가 필요한 `if`는 도구가 오류로 거절합니다. `if`를 판정하려면 같은 조건을 `active`로 적어 답을 받고 이름을 `if-reading/`으로 시작합니다. 모든 조건은 같은 값을 읽으므로, 시험이 이런 폼의 `./이름 === 값` 조각을 같은 뜻의 `if`로 바꿔 엔진에 줍니다([modelAnswers.ts](../../../src/core/engine/__tests__/fixtures/modelAnswers.ts)).
- `node --import tsx tools/model-scenes/compare.mts <정답 파일> [--report <파일>] [--shrink <개수>]`는 일치와 차이, 거부 사유별 폼 수를 출력합니다. 폼 이름과 축소 결과는 `--report`로 저장합니다. 축소하지 못하면 그 폼에 이유를 적고 비교를 계속합니다. 거부를 뺀 폼 200개당 차이 수를 계산하며, 하나도 열지 못하면 `null`로 적습니다. JSON 보고서는 차이가 난 폼의 원문과 처음 달라진 입력(초기화가 0), 경로와 양쪽 값을 담습니다. 폼마다 처음 달라진 자리 하나만 말하므로, 앞뒤의 코드가 모두 틀린 폼에서는 뒤의 코드가 더 틀리게 된 것이 드러나지 않습니다. 앞뒤를 견줄 때는 입력마다 견줍니다. `--shrink`는 앞에서부터 지정한 수만큼 Lean에 다시 물으며 첫 차이까지의 입력과 선언에서 원소나 키를 하나씩 지웁니다. 선언의 타입을 유지하고 모델이 모든 입력에 답하며 마지막 입력에서 처음 차이가 나는 후보만 남깁니다. 경로와 양쪽 값이 모두 같아야 합니다. 로드 오류는 잘못된 선언이 같은 오류를 낼 수 있어 스키마를 그대로 두고 입력만 줄입니다. 값 차이를 예외나 거부로 바꾼 후보는 버립니다. 한 번 더 지울 수 없을 때 멈추므로 여러 항목을 함께 지워야 나오는 더 작은 폼은 놓칠 수 있습니다.
- 거부하던 모양을 새로 열 때는 그 모양을 쓰는 폼을 맞는 묶음에 더합니다. 그러지 않으면 새로 연 모양을 표가 거의 보지 못합니다.
- 값의 변환은 모델이 정하지 않으므로 제품의 [변환표](../../../src/core/engine/DETAIL.md#value-acceptance--원본의-수용과-변환)를 모델에 넣어 실행합니다.
- 제품은 `type`이 없는 선언에서 `const`와 `enum`의 값이나 `properties`, `items`, `prefixItems`의 구조로 타입을 추론하고, 모델은 적힌 `type`만 읽습니다. 추론은 화면에 쓸 노드를 고르는 규칙이며 값을 제한하지 않습니다([결정](../../behavior/DECISIONS.md)의 "타입을 적지 않은 필드의 값"). 그래서 타입을 적지 않은 폼의 값도 모델의 답과 견줍니다. 노드의 종류는 모델에 없으므로 엔진의 시험이 정합니다.
- 숫자는 자연수입니다. 꺼진 필드에 직접 쓰는 입력과 값이 없는 배열의 메서드는 표에 없습니다.
