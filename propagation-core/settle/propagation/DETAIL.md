# propagation — 상세

## Requirements

### 메커니즘

연산 하나는 입력을 저장된 원본에 설치하고(`utils/install`), `settle`을 한 번 거친 뒤 `commit`으로 끝납니다. `settle`은 이전 연산에서 넘어온 작업 목록(`pending`)과 이번 설치가 표시한 출현을 큐에 넣고 `propagate`로 첫 Solve를 돌립니다. 큐는 랭크 순이며, 관계의 강연결 성분 하나가 랭크 하나를 공유합니다. 출현마다 `isStale`이 읽은 사실과 비교 키를 비교해 stale일 때만 `evaluate`하고 `store`가 키와 검증 stamp를 남깁니다. 루프 성분은 `runLoop`이 같은 세 함수로 sweep하며 멤버마다 서로 다른 튜플 64개까지 청구합니다. 첫 Solve가 성공하면 `react`가 기본값을 대기 관계에 따라 하나씩 설치하고 다시 Solve하며, 주입 층이 쓰는 동안 반복합니다. 예산 오류가 나면 `selectCheckpoint`가 커밋할 상태를 고르고, `commit`이 커밋 규칙, 조상 출력 재구성, 게시값 교체, 리스너 통지를 수행합니다.

### 불변식과 각각이 막는 실패

- 영속 열의 모든 쓰기는 저널 항목(열, 위치, 이전 값) 또는 표지(`UNDO`, `SOURCE`, `ASIDE`)를 남깁니다. 막는 실패: 예산 오류 뒤 일부만 바뀐 상태가 커밋되는 것.
- stale 판정, 평가, 저장은 출현 종류와 관계없이 하나씩입니다. 막는 실패: 루프 멤버와 일반 유도 필드가 같은 입력에 다른 값을 내는 것.
- 검증은 `verifiedAt`에 stamp로 남고, 도달했지만 검증되지 않은 출현은 `pending`으로 다음 연산에 넘어갑니다(MODEL 228). 막는 실패: 여전히 던지는 선언이 다음 연산에서 다시 보고되지 않는 것.
- 첫 Solve가 실패하면 체크포인트는 호출자의 원본(S0 + w)과 기억 M0, 마지막 완전 sweep의 진단 읽기이고, 나중 Solve나 주입 층의 실패면 첫 Solve의 상태입니다(MODEL 343-347). 커밋 규칙은 해(solution)에만 적용합니다. 막는 실패: 진단 상태 위에서 출발 해석기가 원본을 바꾸는 것.
- 출현·이탈·허가 보유자는 마지막 해의 연산 기준 x0(`baselineOp`)에 대해 판정합니다(MODEL 98 항목 6, 345). 막는 실패: 진단 커밋 뒤의 연산이 진단 상태를 기준으로 출현을 놓치는 것.
- 다른 노드 타입의 허가로 밀려난 보존 부분 트리는 버리지 않고 따로 두며(`setAside`), 커밋 체크포인트에서 한 번 판정합니다(MODEL 84). 막는 실패: 중간 해가 커밋된 트리를 지우는 것.
- 재사용된 인스턴스 범위는 세대(`gen`)가 올라갑니다. 막는 실패: 이전 세대에 만든 노드 뷰가 새 인스턴스의 값을 읽는 것.

### 그룹 사이 가져오기 규칙

| 가져오는 쪽 | 가져올 수 있는 것 |
|---|---|
| `utils/*`, `constants`, `types` | `utils/*`, `constants`, `types` |
| `graph`, `solve`, `react`, `commit` | `utils/*`, `constants`, `types` |
| `operation` | 위의 모든 것, 그리고 `solve`, `react`, `commit`의 `index.ts` |

순환을 끊는 방식: `settle`(operation)이 `react`에 `propagate`를 넘기므로 `react`는 `solve`를 가져오지 않습니다. `createItem`과 `installInitial`은 서로를 부르는 재귀(항목의 초기값이 중첩 항목을 만듦)이며 같은 `utils/instances` 안의 파일 순환 하나로 남깁니다.

### 알려진 한계

- `nodes` 열은 호출자의 노드 뷰를 불투명한 객체로 담습니다. 인스턴스화 때 비우고 롤백 때 잘라내므로 코어에 남아 있습니다.
- 지원하지 않는 형태는 `refuseUnsupported`가 "unsupported: ..."로 던집니다(예: 접두 자리를 비우는 튜플 길이, 범위 밖 인덱스의 동사).

## API Contracts

- 최상위 `index.ts`: 상수(출현 종류, 허용 종류, 노드 타입), 타입 `Form`, `Graph`, `Instrument`, `finalize`, 연산(`createForm`, `write`, `merge`, `load`, `resetSubtree`, `setContext`, `insertItem`, `removeItem`, `clearItems`, `runBatch`), 읽기(`findOccurrence`, `readPath`, `collectSource`, `isMisfit`, `readExtent`, `readGroupValue`, `readOriginal`, `readOutput`, `readVerbExtent`).
- 읽기 함수 중 일부와 상수 대부분은 현재 엣지가 가져가는 목록입니다. 엣지를 계약 위에 다시 쓰면 이 목록은 줄어듭니다.

## Last Updated

그룹 구성, 가져오기 규칙, 불변식, 최상위 `index.ts`의 export가 바뀔 때 갱신합니다.
