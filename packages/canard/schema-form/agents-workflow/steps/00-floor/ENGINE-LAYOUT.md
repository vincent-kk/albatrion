# 엔진 폴더 배치

`src/core/engine`의 최상위 폴더와 `settle` 내부를 자료, 일, 기초 재료로 나누는 배치입니다. Vincent가 배치와 이름을 확정했습니다. 모델링이 오래 걸리고 동작이 바뀔 수 있으므로, 지금의 테스트가 유효할 때 구조부터 바꿉니다. 모델에 따른 동작 변경은 모델링을 마친 뒤에 합니다. 어디까지 적용했는지는 [적용 순서](#적용-순서)에 있습니다.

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
│   ├── calculate/         값과 형상을 계산해 노드에 반영한다
│   └── validate/          값을 검증한다 (validationScheduling 포함)
├── foundations/           양쪽이 함께 쓰는 기초 재료
│   ├── constants/
│   ├── types/
│   └── utils/
└── assets/                계산 모델 문서
```

묶는 폴더는 복수형으로 쓰고, `processes`의 네 모듈은 하는 일을 나타내는 동사로 씁니다.

- `compile`은 작성된 스키마를 청사진으로 바꾸는 단계만 뜻합니다. 계산 그래프의 컴파일은 `calculate`에, 검증기의 컴파일은 `validate`에 남습니다.
- `dispatch`는 조작의 입구입니다. 마운트와 검증 요청처럼 쓰기가 아닌 조작도 접수하며, 내보내는 조작 함수가 이미 `dispatch`로 시작합니다.
- `calculate`는 값과 형상의 계산 전체입니다. 준비, 번역, 정착, 반영을 모두 맡으므로 `settle`은 그 안의 정착 단계만 가리킵니다.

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
│   ├── state/             실행 중인 폼 상태의 타입과 읽기 함수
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
- `form`은 실행 중인 상태의 이름으로 쓰지 않습니다. 모델의 `Form`은 변하지 않는 선언 목록이고 실행 중인 자료는 `State`입니다. 모델과 같은 이름인 `State`를 씁니다.
- `output`은 이름으로 쓰지 않습니다. 이 엔진에서 output은 필드가 내보내는 값인 `outputValue`를 뜻하고, 그 값은 `settle`이 계산합니다.

| 옮기기 전 | 지금 | 이유 |
| --- | --- | --- |
| `blueprintInput`의 `buildGraphInput`과 `buildGuard` | `prepare` | 폼을 만들 때 한 번 호출합니다. |
| `blueprintInput`의 `readRow`, `readEntry`, `readDeclarationIds`, `readEffectiveSchema` | `reflect` | 조작의 결과를 노드에 반영할 때 씁니다. 계산기의 타입을 사용하므로 최상위 `structures/blueprint`에는 둘 수 없습니다. 주입 콜백에 넘길 스키마에도 쓰므로 `prepare`가 `index.ts`로 골라 넣습니다. |
| `blueprintInput`에서 작성된 선언만 다루던 함수 | 읽기만 하면 최상위 `structures/blueprint`, 새 선언이나 조건을 만들면 `processes/compile` | 계산기가 아니라 작성된 선언의 뜻을 다룹니다. 지금은 `prepare`만 쓰는 함수도 있지만 청사진의 규칙을 한곳에서 읽도록 Vincent가 정했습니다. |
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

| 옮기기 전 | 지금 | 이유 |
| --- | --- | --- |
| `blueprint` | 타입과 읽기 함수는 `structures/blueprint`, 나머지는 `processes/compile` | 원래 폴더는 대부분 청사진을 만드는 코드였습니다. 통째로 `processes`에 두면 청사진 타입을 쓰는 `record`가 `processes`에 의존합니다. |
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
- **계산기의 입력은 `authored`로 청사진을 가리키지만, 정착과 그래프 컴파일은 그것을 직접 읽지 않습니다.** 읽는 곳은 입력을 만드는 `buildGraphInput`과 결과를 노드에 반영하는 `reflect`입니다. `dependencyDirection.test.ts`가 검사합니다. 같은 이유로 스키마에 기여할 선언을 고르는 규칙은 청사진의 `selectFacetDeclarations`와 계산기의 `selectFacets` 두 곳에 있으며, `facetSelection.test.ts`가 둘이 같은 결과를 내는지 비교합니다.
- **`prepare`는 `reflect`를 가져오고, `reflect`는 `prepare`를 가져오지 않습니다.**

MVC로 나누는 방법은 택하지 않습니다. 화면이 엔진 밖에 있어 View가 비고, `settle`과 `validation`은 Model과 Control 어느 쪽으로도 볼 수 있습니다.

## 적용 순서

동작과 기대값을 바꾸지 않는 1~5번을 먼저 하고, 모델에 따른 동작 변경은 6번에서 합니다. 동작이 바뀌기 전에는 결과가 같은지만 확인하면 되지만, 둘을 섞으면 실패가 이동 때문인지 모델 때문인지 구별할 수 없습니다. `settle` 안의 단계는 모델이 확정되면 다시 나뉠 수 있습니다.

1. **파일을 옮깁니다. (적용함)** 새 폴더로 옮기되 모듈의 이름은 그대로 둡니다. 다만 `blueprint`는 자료와 분석으로 나뉘므로 분석 쪽은 바로 `compile`이 됩니다.
2. **파일을 나눕니다. (적용함)** 두 가지 일을 하는 파일만 나눕니다. 길기만 한 파일은 나누지 않습니다.
3. **디렉토리 이름을 바꿉니다. (적용함)** `write`, `validation`, `settle`을 먼저 바꾸고 안쪽의 `graph`, `entries`, `propagation`, `publish`, `operation`을 바꿉니다. 바깥쪽 `settle`이 먼저 `calculate`가 되어야 안쪽 `propagation`이 `settle`이라는 이름을 쓸 수 있습니다.
4. **함수와 타입의 이름을 바꿉니다. (적용함)** [엔진 안에서 `form`을 쓰지 않는 이름](#엔진-안에서-form을-쓰지-않습니다)과 새 폴더에 맞춘 이름을 적용했습니다. `engine/index.ts`의 공개 이름은 유지합니다.
5. **블루프린트와 `blueprintInput`을 다시 짭니다. (적용함)** `blueprintInput`을 없앴습니다. 청사진 쪽과 겹치던 구현은 같은 입력으로 비교해 결과가 같은 것만 합쳤고, 다른 두 쌍은 [비교 기록](records/BLUEPRINT-INPUT-DIFFERENCES.md)에 남겼습니다. `compile`에서는 두 가지 일을 하던 파일만 나눴습니다.

   배치를 마친 뒤 엔진 전체에서 같은 규칙을 되풀이한 코드를 모으고, 서로 다른 일이 섞인 함수와 런타임 형을 나눴습니다. 합치지 않은 구현과 나누지 않은 함수는 [기록](records/ENGINE-DUPLICATES.md)에서 이유를 확인합니다.
6. **모델에 맞춰 동작을 바꿉니다.** 모델은 이 저장소 밖의 `wave-recurrence-model`에서 만들며, 진행은 [앞으로 할 일](../../../../../../../wave-recurrence-model/docs/NEXT-ko_kr.md)에서 확인합니다. 바뀌는 기대값마다 근거가 되는 모델의 규칙을 적습니다.

모델링을 하는 동안 `src/core/engine`에 큰 기능을 더하지 않습니다. 모델과 맞지 않으면 다시 써야 합니다.

### 엔진 안에서 `form`을 쓰지 않습니다

`form`은 사용자가 보는 실제 폼을 가리키는 말이므로, 계산 중인 상태나 계산기의 입력에 쓰면 서로 헷갈립니다. 계산기의 입력이던 `FormInput`은 React 컴포넌트와 이름까지 같았습니다.

| 뜻 | 이름 |
| --- | --- |
| 실행 중인 계산의 값, 활성 여부와 변경 기록 | `State` |
| 필드마다 따로 있지 않고 계산 전체가 함께 쓰는 기록 | `SharedState` |
| 상태를 만들고 조작하는 함수 | `allocateState`, `createState`, `mountState`, `operate` |
| 계산 그래프를 컴파일할 입력과 그것을 만드는 함수 | `GraphInput`, `buildGraphInput` |
| 컴파일한 그래프와 컴파일하는 함수 | `CompiledGraph`, `compileGraph` |
| 조작을 받아 결과를 돌려주는 계산기와 그것을 만드는 함수 | `Calculator`, `createCalculator` |

실제 폼을 가리키는 이름은 그대로 둡니다. `FormErrorCode`, `FormWarningCode`, `createFormErrorRecord`와 폼 전체의 초기화를 뜻하는 값 `'form'`, `formReset`이 그렇습니다.

## 이동하면서 정한 것

표에 없던 위치는 [함수별 구분법](#함수별-구분법)으로 정했습니다.

| 내용 | 둔 곳 | 정한 근거 |
| --- | --- | --- |
| 청사진의 타입, `getItemEntries`, `getDeclaredChildNames`, `getFeatureNodeIndex`와 그 보조 | `structures/blueprint` | 읽은 결과를 캐시하는 것은 읽기입니다. 자리 항목을 만드는 `createChildEntry`는 분석과 읽기가 함께 씁니다. |
| `mergeEffectiveSchema`, `mergeSelectedSchema`, `retypeSchema`, `createReferenceResolver`, `throwBlueprintError` | `processes/compile` | 분석의 일이며 다른 모듈은 `index.ts`로 사용합니다. |
| `resolveStorageTargets` | `structures/record` | 가져오기는 없지만 노드의 모양을 읽습니다. |
| `ValidationCadence` 타입 | `foundations/types` | 레코드와 검증이 함께 씁니다. |
| `validationScheduling` | `validation/utils` 안 | 검증의 보조 함수가 사용합니다. 공용 폴더는 소유자의 자식 모듈을 가져올 수 없으므로, 모듈 바로 아래가 아니라 그 폴더 안에 둡니다. |
| `recordBinding`, `engineBinding`, `readBoundEngine` | `calculate/structures/binding` | 계산기와 레코드를 잇는 자료입니다. 레코드를 모르는 `contract`, `graph`, `state`와 섞지 않습니다. |
| 상수 | 쓰는 범위에 따라 `structures`의 각 자료, 한 단계만 쓰면 그 단계 | 자료의 종류를 나타내는 상수만 자료 옆에 둡니다. |
| `resolveSelection`, `collectSelected`, `matchesGate` | `structures/state` | 선택 결과를 읽어 캐시하기만 합니다. 상태를 바꾸는 나머지 `selections`는 `settle/utils`에 있습니다. |
| `lifetimes`, `touches`, `toOccurrenceRef`, `formatPath` | `settle/utils` | `operate`와 `collect`가 함께 씁니다. |
| `sources`, `inactive` | `settle/collect` | 결과를 정리할 때만 씁니다. |
| `verbs`, `resolvers`, `readTarget`, `mountState` | `settle/operate` | 조작을 진행할 때만 씁니다. |

최상위 `utils`에는 사용하는 모듈이 하나뿐인 함수가 남아 있습니다. 표가 폴더 전체를 `foundations`로 정했으므로 이동에서는 나누지 않았습니다.

## 남은 단계에서 함께 처리할 일

- 기대 실패 목록(`tools/step-engine/lists/failing-tests.tsv`)은 파일 경로를 열쇠로 씁니다. 테스트를 옮기는 커밋에서 경로 열도 함께 바꿉니다.
- 경로를 문자열로 적은 곳은 타입 검사가 어긋남을 잡지 못합니다. `eslint.config.js`, `vite.config.ts`, `tools/`, CI의 `partitionSchemaFormUnitFiles.mjs`, `dependencyDirection.test.ts`, `importModel.test.ts`와, 소스를 묶어 불러오는 `itemlessDeclarationsSource.ts`, `observationIdentity/__tests__/capture.test.ts`가 그렇습니다.
- `tools/step-engine/harness`의 `sp4/projectionCheckHook.mjs`, `observeReferenceCohort.mjs`, `seedBudgetExtent.mjs`와 `shapeCheck.mts`는 엔진 소스를 문자열로 찾아 검사 코드를 끼워 넣습니다. 앞의 세 파일은 대상 파일이 없으면 실패합니다. 이름을 바꾸는 커밋에서 찾는 문자열과 끼워 넣는 코드도 함께 고치고, 검사 코드가 실제로 실행되는지 확인합니다.
- `tools/benchmarks/call-counts/counts.mts`는 없는 파일 `core-m1/engine.ts`를 불러와 실행되지 않습니다. 이 배치와 무관한 문제이므로 따로 고칩니다.
