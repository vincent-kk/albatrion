# translate 계약

## Requirements

모든 정착 연산을 [prepare](../prepare/DETAIL.md)가 폼마다 하나씩 준비한 엔진의 수명에 연결합니다.

## API Contracts

바인딩은 엔진과 수명별 레코드를 보관하고, 재진입 쓰기 가드는 폼의 런타임에 둡니다. 마운트는 로드 연산을 보내고 쓰기와 리셋은 현재 수명을 사용합니다. 초기 입력은 구성된 스냅샷을 사용합니다.

엔진은 종류와 무관하게 첫 연산 시점에 폼을 할당하며, 이때 `runtime.context`가 현재 보유한 값을 읽습니다. 폼이 할당되기 전에는 엔진이 자체 문맥을 보관하지 않고, 폼이 할당된 뒤에는 문맥 연산(또는 문맥을 함께 전달하는 로드)으로만 문맥이 바뀝니다. 막는 실패는 바인딩 부착 시점에 `runtime.context`를 고정하고 마운트 진입점만 최신 값을 전달해, 폼 구성과 첫 연산 사이에 `runtime.context`를 바꾼 뒤 쓰기 같은 비로드 연산으로 시작할 때 예전 문맥으로 폼을 할당·평가하고 게시 단계에서 `runtime.context`를 그 값으로 덮어쓰는 것입니다.

## Acceptance Criteria

### entries-lifetime — 루트 바인딩

로드와 재설정 후에도 동일한 루트의 엔진 바인딩을 사용합니다.

### entries-first-context — 첫 연산 시점의 문맥 읽기

폼 구성 뒤 첫 연산 전에 바뀐 `runtime.context`는 첫 연산이 마운트이든 쓰기이든 폼 할당에 반영되며 첫 연산 뒤 `runtime.context`에 그대로 남습니다.

## Last Updated

폼 구성과 정착 입력의 경계가 바뀔 때 갱신합니다.
