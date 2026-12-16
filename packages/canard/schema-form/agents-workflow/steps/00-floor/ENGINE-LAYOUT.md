# 엔진 폴더 배치

`src/core/engine`의 최상위 폴더와 `settle` 내부를 자료, 일, 기초 재료로 나누는 배치입니다. Vincent가 배치와 이름을 확정했으며 소스에는 아직 적용하지 않았습니다. Lean 모델링을 마친 뒤 이 단계에서 모델에 따른 코드 변경과 함께 적용하고, 01 단계는 그다음에 시작합니다.

## 풀려는 문제

자료 구조, 실행 단계, 보조 기능과 공용 코드가 한 층에 나란히 있어서, 폴더 목록만 보고는 무엇이 주된 흐름이고 무엇이 그 재료인지 알 수 없습니다. 목록만으로 "무엇이 있는가"와 "무슨 일이 일어나는가"를 구분할 수 있어야 합니다.

## 배치

```
engine/
├── structures/            무엇이 있는가
│   ├── blueprint/         청사진의 타입과 읽기 함수
│   └── record/            살아 있는 노드의 자료 구조 (navigation과 종류별 표 포함)
├── processes/             무슨 일이 일어나는가
│   ├── compile/           스키마를 청사진으로 바꾼다
│   ├── dispatch/          조작을 접수하고 사건을 배달한다
│   ├── calculate/         값과 형상을 계산해 노드에 반영한다 (현재의 settle)
│   └── validate/          값을 검증한다 (validationScheduling 포함)
├── foundations/           양쪽이 함께 쓰는 기초 재료
│   ├── constants/
│   ├── types/
│   └── utils/
└── assets/                계산 모델 문서
```

묶는 폴더는 복수형으로 쓰고, `processes`의 네 모듈은 하는 일을 나타내는 동사로 씁니다.

- `compile`은 작성된 스키마를 청사진으로 바꾸는 단계만 뜻합니다. 계산 그래프의 컴파일은 `calculate`에, 검증기의 컴파일은 `validate`에 남습니다.
- `dispatch`는 현재의 `write`입니다. 마운트와 검증 요청처럼 쓰기가 아닌 조작도 접수하며, 내보내는 조작 함수가 이미 `dispatch`로 시작합니다.
- `calculate`는 현재의 `settle` 전체입니다. 준비, 번역, 정착, 반영을 모두 맡으므로 `settle`은 그 안의 정착 단계만 가리킵니다.

## 실행 순서

`compile`은 주로 폼을 만들 때 실행합니다. 값을 바꾸는 조작은 다음 순서로 진행합니다.

1. `dispatch`가 조작을 접수합니다.
2. `calculate`가 값과 형상을 확정해 노드에 반영하고 배달할 사건을 준비합니다.
3. `dispatch`가 사건을 리스너에 배달합니다.
4. 검증이 필요하면 `dispatch`의 요청으로 `validate`가 검증합니다.
5. `dispatch`가 검증 결과를 리스너에 배달합니다.

`dispatch`가 각 단계를 호출하지만 `calculate`와 `validate`를 그 안에 두지 않습니다. 폴더의 포함 관계는 누가 호출하는지가 아니라 누구에게만 속하는지로 정합니다. `calculate`는 `dispatch`를 모르고, `validate`의 가드는 `calculate`도 조건을 판정할 때 사용합니다. 둘을 안에 넣으면 `dispatch`가 엔진의 거의 전부가 되어 폴더 목록에서 단계를 읽을 수 없습니다.

## `calculate` 내부

```
calculate/
├── structures/
│   ├── graph/             계산 그래프의 타입
│   ├── state/             실행 중인 폼 상태의 타입과 읽기 함수 (현재의 `Form`)
│   └── contract/          계산기에 넣고 받는 자료의 타입
└── processes/
    ├── prepare/           그래프를 컴파일하고 계산기를 조립한다
    ├── translate/         노드에 대한 조작을 계산기의 조작으로 번역한다
    ├── settle/            값이 멈출 때까지 계산하고 확정한다
    │   ├── operate/       조작 하나를 진행한다
    │   ├── solve/         원본에서 정해지는 것을 계산한다
    │   ├── react/         기본값과 주입을 쓴다
    │   ├── commit/        결과를 확정한다
    │   ├── collect/       바뀐 것을 결과로 정리한다
    │   └── utils/         위 단계들이 함께 쓰는 상태 변경과 계산 함수
    └── reflect/           결과를 노드에 반영하고 사건을 준비한다
```

`prepare`는 폼을 만들 때 한 번 실행하고, 조작마다 `translate` → `settle` → `reflect` 순서로 실행합니다.

- `settle`은 [계산 모델](../../../src/core/engine/assets/MODEL.md)의 `Settle`을 수행하고, 끝에 바뀐 것을 `collect`로 정리합니다. `Settle`은 쓰기를 넣고, 반응이 더 쓰지 않을 때까지 `solve`와 `react`를 반복한 뒤 `commit`하는 계산입니다. 노드 반영은 값이 멈춘 다음의 일이므로 `settle`이라고 부르지 않습니다.
- `reflect`는 리스너를 호출하지 않습니다. 사건을 대기열에 넣는 데까지만 맡고 배달은 `dispatch`가 합니다.
- `settle`과 계산 그래프의 컴파일은 노드와 레코드를 모릅니다. 노드를 아는 곳은 `translate`, `reflect`와, `prepare`에서 계산기를 루트 노드에 연결하는 `attachEngineBinding`입니다. `collect`는 계산기 내부 상태를 직접 읽으므로 `settle`에 두고, `reflect`는 정리된 결과만 받습니다.
- `settle` 안에는 `structures`와 `processes`를 다시 두지 않습니다. 자료는 `calculate/structures`에 있고 남은 폴더가 모두 단계이므로 한 층을 더하면 깊어지기만 합니다.
- `form`은 실행 중인 상태의 이름으로 쓰지 않습니다. 현재의 `Form` 타입은 마운트된 폼의 값, 활성 여부, 변경 기록과 조작 중의 임시 자료를 담지만, 모델의 `Form`은 변하지 않는 선언 목록이고 실행 중인 자료는 `State`입니다. 모델과 같은 이름을 쓰도록 타입을 `State`로 바꾸며, 순서는 [`Form`을 `State`로 바꾸는 순서](#form을-state로-바꾸는-순서)를 따릅니다.
- `output`은 이름으로 쓰지 않습니다. 이 엔진에서 output은 필드가 내보내는 값인 `outputValue`를 뜻하고, 그 값은 `settle`이 계산합니다.

| 현재 | 이후 | 이유 |
| --- | --- | --- |
| `blueprintInput`의 `describeBlueprint`와 `buildGuard` | `prepare` | 폼을 만들 때 한 번 호출합니다. |
| `propagation/graph` | `prepare` | 선언을 계산 그래프로 컴파일합니다. |
| `entries` | `translate` | 노드와 값을 계산기의 번호와 조작으로 바꿉니다. 계산기를 만드는 `attachEngineBinding`은 `prepare`로 갑니다. |
| `propagation/operation` | `settle/operate` | 조작의 원본 설치와 단계의 순서를 맡습니다. |
| `propagation/solve`, `react`, `commit` | `settle` 안의 같은 이름 | 모델의 `Settle`을 수행합니다. |
| `propagation/engine`의 `createPropagationEngine` | `prepare` | 그래프와 상태를 묶어 계산기를 조립합니다. |
| `propagation/engine`의 `runOperation`, `writeTarget`, `verbs` | `settle/operate` | 조작 하나를 진행합니다. |
| `propagation/engine`의 `collectOutcome`, `buildReading`, `collectFailureReports` | `settle/collect` | 확정된 상태를 결과로 정리합니다. |
| `propagation/types`, `constants` | `structures` | 계산 그래프와 폼 상태를 정의하며 여러 단계가 함께 씁니다. |
| `propagation/utils`의 `address`, `readings`, `values` | `structures/state` | 상태를 읽기만 합니다. |
| `propagation/utils`의 `install`, `instances`, `presence`, `positions`, `cells`, `queue`, `journal`, `reports` | `settle/utils` | 상태를 바꿉니다. |
| `propagation/utils`의 `equations`, `budget`, `errors` | `settle/utils` | 계산을 실행하고 예산을 청구합니다. |
| `propagation/utils`의 `selections` | 읽는 함수는 `structures/state`, 바꾸는 함수는 `settle/utils` | 두 성격이 섞여 있습니다. `address`와 `readings`가 사용하므로 먼저 나눠야 `structures`가 `settle`에 의존하지 않습니다. |
| `settle/types/engineContract` | `structures/contract` | 계산기에 넣고 받는 자료를 정의합니다. |
| `publish` | `reflect` | 확정된 결과를 노드에 반영하고 사건을 준비합니다. |

## 나누는 기준

| 폴더 | 들어가는 것 |
| --- | --- |
| `structures` | 그 자체가 자료이거나 자료를 읽기만 하는 코드입니다. |
| `processes` | 자료를 만들거나 바꾸거나 판정하는 코드입니다. |
| `foundations` | `structures`와 `processes`를 전혀 모르는 코드입니다. 이 조건이 없으면 관련 없는 코드가 쌓입니다. |

의존은 `processes` → `structures` → `foundations` 방향으로만 흐릅니다. `processes`는 `foundations`도 직접 사용합니다. 타입만 가져오는 것도 의존으로 봅니다.

## 옮기는 폴더와 이유

| 현재 | 이후 | 이유 |
| --- | --- | --- |
| `blueprint` | 타입과 읽기 함수는 `structures/blueprint`, 나머지는 `processes/compile` | 현재 폴더는 대부분 청사진을 만드는 코드입니다. 통째로 `processes`에 두면 청사진 타입을 쓰는 `record`가 `processes`에 의존합니다. |
| `behaviors` | 폴더를 없애고 함수별로 나눔 | 성격이 다른 네 가지가 섞여 있습니다. 갈 곳은 [함수별 구분법](#함수별-구분법)의 예시에 있습니다. |
| `validationScheduling` | `processes/validate` 안 | 엔진 안에서 함수를 호출하는 곳은 `validation`뿐입니다. |
| `navigation` | `structures/record` 안 | 레코드 트리를 읽기만 합니다. `settle`과 `write`가 함께 쓰므로 어느 한쪽에 둘 수 없고, `foundations`에 두면 `record`와 서로를 참조합니다. |
| `record` | `structures` | `settle`, `validation`과 `write`가 모두 사용하므로 한 흐름에 속하지 않습니다. |
| `write` | `processes/dispatch` | 조작의 접수와 사건의 배달을 수행합니다. |
| `settle` | `processes/calculate` | 값과 형상을 계산해 노드에 반영합니다. 내부 배치는 위의 표를 따릅니다. |
| `validation` | `processes/validate` | 값을 검증합니다. |
| `constants`, `types`, `utils` | `foundations` | 다른 엔진 폴더를 가져오지 않습니다. |

## 함수별 구분법

폴더 이름이나 폴더 사이의 가져오기만으로는 위치를 정할 수 없습니다. 한 폴더에 성격이 다른 함수가 섞여 있기 때문입니다. 옮길 때 함수마다 아래 순서로 정합니다.

1. **함수를 읽고 하는 일을 한 문장으로 적습니다.** 두 가지 일이 나오면 먼저 나눕니다.
2. **실제 사용자를 찾습니다.** 가져오기만 보지 않고 객체를 통한 사용도 찾습니다. `node.behavior`처럼 노드에 붙은 자료는 가져오지 않는 모듈도 읽습니다. 테스트와, 함수를 골라 넘기기만 하는 코드는 사용자로 세지 않습니다.
3. **사용하는 모듈이 하나면 그 모듈 안에 둡니다.** 노드나 청사진에 붙는 자료는 예외로 4번을 따릅니다.
4. **사용하는 모듈이 여럿이면 성격으로 정합니다.**
   - 값과 기초 타입만 알면 `foundations`에 둡니다.
   - 자료 자체이거나 자료를 읽기만 하면 그 자료가 있는 `structures`에 둡니다. 읽은 결과를 캐시하는 것은 읽기로 봅니다.
   - 자료를 만들거나 바꾸거나 판정하면 그 일을 실제로 실행하는 `processes`의 모듈에 두고, 다른 모듈은 `index.ts`로 사용합니다.
5. **정한 위치에서 의존 방향을 확인합니다.** `structures`가 `processes`를 가져오게 되면 함수를 더 작게 나누거나 위치를 다시 정합니다.
6. **같은 일을 하는 함수가 이미 있는지 확인합니다.** 있으면 같은 입력으로 두 함수를 실행해 비교합니다. 결과가 다르면 기록만 남기고, 합치는 일은 옮기는 커밋과 나눕니다.

### 예시: `behaviors`

| 내용 | 사용자 | 갈 곳 | 정한 근거 |
| --- | --- | --- | --- |
| 종류별 표와 `selectBehavior` | `node.behavior`를 통해 `settle`, `write`, `validation`과 `engine/utils`, 노드를 만드는 `core/surface` | `structures/record` | 노드에 붙는 자료입니다. 가져오기만 보면 `settle`만 사용하는 것처럼 보입니다. |
| `readAcceptedValue`와 `convert`, `isMember`, `parseNumber` | `publish`, `core/surface` | `foundations/utils` | 값과 스키마 타입 이름만 압니다. `readAs`와 규칙이 겹치며 [결과가 다른 입력](records/VALUE-CONVERSION-DIFFERENCE.md)이 있습니다. |
| `omitTrailingEmptyArray` | `propagation`의 `readings`와 `react` | `foundations/utils` | 값만 압니다. `structures/state`로 갈 함수가 사용하므로 `processes`에 둘 수 없습니다. |
| `rejectArrayOperation` | `entries` | `calculate`의 `translate` | 사용하는 모듈이 하나입니다. |

종류별 폴더 여덟 개는 표 파일 하나로 합칩니다. 각 행은 종류, 전략, 입력 완료 방법만 가지며 `string`과 `union`만 입력 완료 방법이 다릅니다.

## 모듈 경계

묶음 폴더는 모듈이 아닙니다. 모듈은 `index.ts`를 가지며, 형제 모듈은 서로의 `index.ts`로만 가져오고 순환하지 않습니다.

- **`engine/structures`의 `blueprint`와 `record`는 각자 모듈입니다.** 엔진 밖에서도 이름을 사용하므로 공개 범위를 `index.ts`로 관리합니다.
- **`calculate/structures`는 `index.ts`가 없는 공용 폴더입니다.** `calculate` 안의 모듈이 필요한 파일을 직접 가져옵니다. 모듈로 만들면 타입과 읽기 함수 수십 개를 `index.ts`에 나열해야 합니다. `calculate` 밖에서는 가져오지 않습니다.
- **`structures`는 `processes`를 가져오지 않습니다.** 공용 폴더가 그것을 쓰는 모듈을 다시 가져오면 순환이 생깁니다.
- **`prepare`는 `settle`을 `index.ts`로 가져오고, `settle`은 `prepare`를 가져오지 않습니다.** 그래프를 컴파일할 때 `installValue`, `markSource`, `evaluate`처럼 나중에 실행할 함수를 골라 그래프에 넣습니다. 고르는 코드는 사용자로 세지 않으므로 이 함수들은 실행하는 `settle`에 두고, 필요한 이름만 `settle/index.ts`가 내보냅니다. 현재 기준으로 12개입니다.

MVC로 나누는 방법은 택하지 않습니다. 화면이 엔진 밖에 있어 View가 비고, `settle`과 `validation`은 Model과 Control 어느 쪽으로도 볼 수 있습니다.

## 적용 순서

계산기 내부는 모델에 맞춰 바뀌므로 구조만 먼저 정리하면 같은 코드를 두 번 고칩니다. 그래서 한 시기에 모두 하되 아래 순서로 나누어 커밋합니다.

1. **모델링을 마칩니다.** 모델은 이 저장소 밖의 `wave-recurrence-model`에서 만들며, 진행은 [앞으로 할 일](../../../../../../../wave-recurrence-model/docs/NEXT-ko_kr.md)에서 확인합니다.
2. **이 문서를 완성된 모델과 대조합니다.** `settle` 안의 단계와 이름은 모델의 용어에 맞춰 바꿀 수 있습니다. 모델은 계산, 기본값, 주입을 파동으로 나눕니다.
3. **폴더를 옮기고 `Form`을 `State`로 바꿉니다.** 동작과 기대값은 그대로 두고, 전체 테스트가 옮기기 전과 같은지 확인합니다. 이름은 폴더를 옮긴 다음 [별도의 커밋](#form을-state로-바꾸는-순서)으로 바꿉니다.
4. **모델에 맞춰 동작을 바꿉니다.** 바뀌는 기대값마다 근거가 되는 모델의 규칙을 적습니다. 현재 엔진과 다른 장면은 [차이 목록](../../../tools/automaton-model/DIFFERENCES-ko_kr.md)에 있습니다.
5. **함수를 나누고 나머지 이름을 정리합니다.** [함수별 구분법](#함수별-구분법)을 사용합니다. 4번에서 사라진 코드는 정리하지 않아도 됩니다.

3번과 4번을 섞지 않습니다. 동작이 바뀌기 전에는 결과가 같은지만 확인하면 되지만, 섞으면 실패가 이동 때문인지 모델 때문인지 구별할 수 없습니다.

모델링을 하는 동안 `src/core/engine`에 큰 기능을 더하지 않습니다. 옛 구조로 쌓인 코드는 옮길 양을 늘리고 모델과 맞지 않으면 다시 써야 합니다.

### `Form`을 `State`로 바꾸는 순서

4번에서 모델의 용어로 새 코드를 쓰기 때문에 이름은 그 전에 바꿉니다. 계산기 안에는 `state`라는 변수가 이미 다른 자료를 가리키는 곳이 있습니다. 이 변수들을 먼저 비우지 않으면 한 함수에 `state`가 둘이 되고, `const state = form.injections`는 자기 자신을 읽는 `const state = state.injections`가 됩니다. 그래서 아래 순서로 나누어 커밋하고, 커밋마다 타입 검사와 전체 테스트를 실행합니다.

1. **이미 있는 `state` 변수를 타입에 맞는 이름으로 바꿉니다.**

   | 현재 가리키는 타입 | 이후 | 위치 |
   | --- | --- | --- |
   | `EngineState` | `engineState` | `propagation/engine` |
   | `InjectionState` | `injectionState` | `form.injections`를 받는 `solve`, `react`와 `propagation/utils`의 지역 변수 |
   | `FillState` | `fillState` | `react`의 `fillWaitingDefaults` |

2. **`EngineState`의 필드를 바꿉니다.** `form`은 `state`로, `resolvingForm`은 `resolvingState`로 바꿉니다.
3. **타입과 변수를 바꿉니다.** `Form` 타입은 `State`로, 그 타입의 변수 `form`은 `state`로, 파일 `form.ts`는 `state.ts`로 바꿉니다.

다음 이름은 바꾸지 않습니다.

- `CompiledForm`, `UnsupportedForm`, `FormInput`과 `FormEngine`은 실행 중인 상태가 아니라 폼의 정의나 계산기를 가리킵니다.
- `FormLevelState`는 필드별 상태와 구분되는 폼 전체의 상태를 뜻합니다.
- `entries`와 `publish`의 `state` 변수는 `Form`을 다루지 않는 함수에 있어 충돌하지 않습니다.

## 적용할 때 함께 처리할 일

- `tools/step-engine/settle`의 적용 전 엔진 사본은 폴더를 옮기기 전에 지웁니다. `tools/benchmarks/call-counts/counts.mts`가 이 경로를 참조하므로 먼저 확인합니다.
- 기대 실패 목록(`steps/*/records/failing-tests.tsv`)은 파일 경로를 열쇠로 씁니다. 테스트를 옮기는 커밋에서 경로 열도 함께 바꿉니다. 바꾸지 않으면 옮긴 사례가 모두 새 실패로 보입니다.
- `settle/INTENT.md`에서 `behaviors`를 가리키는 문장을 새 위치에 맞춥니다. 종류별 표는 이미 종류별 계산 행의 소유를 적고 있는 `record`로 가므로 `settle`이 종류별 행 구현을 가져오지 않는다는 조항은 그대로 지킵니다.
- `record`가 `validationScheduling`의 `ValidationCadence` 타입을 가져옵니다. 이 타입을 먼저 `record`나 `foundations/types`로 옮겨야 `structures`가 `processes`에 의존하지 않습니다.
- 엔진 밖에서는 `selectBehavior`, `readAcceptedValue`와 `scheduleValidationSlot`도 사용합니다. `selectBehavior`는 `record`, `scheduleValidationSlot`은 `validate`의 `index.ts`가 내보내고, `readAcceptedValue`는 `engine/index.ts`가 `foundations`에서 바로 내보냅니다. `engine/index.ts`의 공개 이름은 그대로 유지합니다.
- `eslint.config.js`와 `vite.config.ts`에는 엔진 하위 폴더 경로가 적혀 있습니다. 경로가 어긋나면 규칙과 테스트 선택이 오류 없이 빠질 수 있으므로 함께 고치고, 적용 범위가 그대로인지 확인합니다.
- `tools/step-engine`과 `tools/benchmarks`도 엔진 내부 경로를 참조하므로 함께 고칩니다.
- `tools/step-engine/harness`의 `sp4/projectionCheckHook.mjs`, `observeReferenceCohort.mjs`, `seedBudgetExtent.mjs`와 `shapeCheck.mts`는 엔진 소스를 문자열로 찾아 검사 코드를 끼워 넣으므로 타입 검사가 어긋남을 잡지 못합니다. 앞의 세 파일은 대상 파일의 경로가 어긋나면 오류 없이 검사를 건너뜁니다. 폴더를 옮기는 커밋에서 경로를, 이름을 바꾸는 커밋에서 찾는 문자열과 끼워 넣는 코드의 `form`, `state`를 함께 고치고, 검사 코드가 실제로 실행되는지 확인합니다.
- [이름 규칙](../../../../../../NAMING_CONVENTIONS.md)이 변수 이름의 예로 `Form`과 `form`을 들고 있으므로, 타입 이름을 바꾸는 커밋에서 예시도 바꿉니다.
- `.filid/config.json`의 `structure.organNames`에 `structures`, `processes`, `foundations`를 추가합니다. 기본 공용 폴더 이름이 아니므로 등록한 뒤 filid 검사로 분류를 확인합니다.

## 적용하면서 정할 것

아래 항목은 미리 정하지 않습니다. 옮기는 시점에 [함수별 구분법](#함수별-구분법)으로 하나씩 정하고 결과를 이 문서의 표에 더합니다.

- `blueprint`의 함수를 읽기와 만들기로 하나씩 분류해야 합니다. `getDeclaredChildNames`, `getItemEntries`와 `getFeatureNodeIndex`는 `settle` 등이 쓰는 읽기 함수 후보입니다. `mergeEffectiveSchema`, `createReferenceResolver`와 `throwBlueprintError`는 엔진의 다른 모듈도 사용하므로 위치를 따로 판단합니다.
- `propagation/engine`의 나머지 폴더(`lifetimes`, `sources`, `inactive`, `touches`, `resolvers`)는 `settle`로 갑니다. 조작의 진행과 결과 정리가 함께 쓰는 것이 있으므로 `operate`, `collect`, `utils` 중 어디에 둘지 파일별로 정해야 합니다.
- `propagation/utils`의 읽기와 변경 구분은 파일 이름과 가져오기 관계로 판단했습니다. 옮기기 전에 함수별로 확인해야 합니다.
- `settle`의 `constants`와 `utils`, `engineContract` 밖의 `types`는 위치를 정하지 않았습니다.
- 최상위 `utils`에는 `resolveStorageTargets`처럼 가져오기 없이 노드의 모양을 읽는 함수가 있습니다. `foundations`의 조건에 맞는지 함수별로 확인하고, 맞지 않으면 `structures`로 옮깁니다.
- `blueprintInput`의 `readRow`, `readEntry`, `readDeclarationIds`와 `describeSchema`는 `publish`가 조작 중에 사용합니다. 최상위 `structures/blueprint`로 올릴 후보입니다.
