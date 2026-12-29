# blueprint 자료 계약

## Requirements

분석의 허용 범위, 정적 오류와 증거의 의미는 [compile 계약](../../processes/compile/DETAIL.md)이 정합니다. 이 모듈은 그 결과의 형과 읽기만 제공하여, 청사진을 읽는 모듈이 분석 코드에 의존하지 않게 합니다.

## API Contracts

자리 항목은 처음 요청할 때 만들고 형판의 수명 동안 다시 사용합니다. 자식 간선을 만드는 함수와 선언 증거를 옮기는 함수는 분석과 자리 읽기가 함께 사용합니다. 두 곳이 다른 방법으로 간선을 만들면 같은 선언의 증거가 자리에 따라 사라집니다.

선언의 전체 순서, 스키마에 기여할 선언의 선택과 `if` 조건이 읽는 이름도 이곳에서 읽습니다. 병합과 계산기 입력의 생성이 같은 규칙을 쓰지 않으면 같은 선언이 두 곳에서 다른 순서나 다른 기여로 해석됩니다.

여러 길의 조건을 잇는 함수(`joinGates`)와 이은 조건 뒤에 있는 작성된 조건을 읽는 함수(`listGates`)도 이곳에 있습니다. 분석과 틀의 뿌리가 함께 조건을 이으므로, 한곳에서 이어야 같은 길을 묻는 조건이 하나로 남습니다. 뜻은 [선언과 길의 계약](../../processes/compile/buildNodes/DETAIL.md#한-주소의-선언은-하나이고-길을-모두-지닙니다)이 정합니다.

## Acceptance Criteria

### blueprint-readers — 읽기가 청사진의 뜻을 바꾸지 않습니다

읽기는 작성 순서, 선언 번호와 조건의 상대 위치를 그대로 전합니다. 자리 항목의 정체성은 [array-slots](../../processes/compile/DETAIL.md#array-slots--배열-자리-항목의-정체성)를 따릅니다.

## Boundary Exemptions

### `types/` — 분석 결과의 형

- **Consumers**: `entry-point`
- **Direct import**: `not allowed`
- **Reason**: 분석하는 모듈과 결과를 읽는 모듈이 같은 형을 사용하도록 형의 정본을 이곳에 두고 이름으로 내보냅니다.

### `utils/` — 형판과 선언의 읽기

- **Consumers**: `entry-point`
- **Direct import**: `not allowed`
- **Reason**: 자리 항목은 완성된 형판의 메모이고 선언을 읽는 함수는 작성된 선언의 뜻을 다루므로 청사진에 두며, 다른 모듈은 진입점으로만 접근합니다.

## Last Updated

청사진의 형이나 읽기 함수의 계약이 바뀔 때 갱신합니다.
