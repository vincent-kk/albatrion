# operation 계약

## Requirements

[계산 모델의 Settlement](../../assets/MODEL.md#settlement)는 유도와 반응의 순서 및 체크포인트를 정합니다. 조작은 현재 작업 상태에 값을 설치하고 결과를 확정에 넘깁니다. 범위와 계보는 한 호출의 수명을 갖습니다.

## API Contracts

정규화한 입력과 마운트 상태를 받아 확정한 읽기 및 해당 호출의 보고를 돌려줍니다. 공개 경계는 호출자의 각 입력을 독립된 조작으로 넘깁니다. 열린 배치에서도 각 호출은 결과를 즉시 확정합니다.

## Acceptance Criteria

### operation-checkpoint — 정착 실패 시 저장할 기준

첫 성공 해에서 반응 전 체크포인트를 확보합니다. 첫 유도가 실패하면 마지막 성공 기준을 유지하고 진단 읽기를 전달합니다.

### operation-load — 초기 보호 범위와 배열 위치

스냅숏 정렬은 배열 편집과 전체 배열 쓰기의 작업 상태에서 계산합니다. 확정이 정렬된 스냅숏을 저장합니다.

### operation-ineffective-input — 바뀌지 않는 입력

현재 맥락과 같은 맥락 입력은 아무 흔적도 남기지 않습니다. 유도를 실행하지 않고 직전 공개 읽기를 그대로 돌려줍니다.

### operation-virtual-return — 가상 그룹에 대한 핸들러 반환

호출자나 핸들러가 가상 그룹 주소에 구성원 수와 길이가 같은 배열도 undefined도 아닌 값을 쓰면 `INVALID_VIRTUAL_NODE_VALUES`를 던지고 아무것도 확정하지 않습니다. 참조 해석기의 읽기를 따르며, 주소를 찾지 못한 반환의 `INJECT_TARGET_MISSING`과 다릅니다. 확정하지 않으므로 호출 전 상태가 그대로 남습니다.

### operation-refused-callback-writes — 콜백 안 공개 쓰기의 거절

이탈 값 해결자(선언한 함수와 등록한 `onInactive`)가 실행되는 동안 시도한 공개 쓰기는 하나도 적용하지 않고, 시도마다 `resolverWriteRefused` 보고 하나를 남깁니다. 쓰기 레이어가 보고마다 `WRITE_IN_INACTIVE_RESOLVER` 경고 하나를 전달하므로, 해결자 하나가 여러 번 쓰면 경고도 그만큼 받습니다. 첫 시도만 남기면 나머지 거절된 쓰기가 소비자에게 보이지 않습니다. `injectTo` 핸들러의 거절은 반응 층 계약대로 핸들러마다 첫 주소 하나를 보고합니다.

## Last Updated

이 문서는 조작의 현재 경계를 설명합니다.
