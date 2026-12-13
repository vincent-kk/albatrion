# propagation — 정적 그래프 위의 형상 전파 코어

## Purpose

컴파일된 정적 그래프 위에서 한 폼의 상태(원본, 읽기, 비교 키, 생존, 게시값)를 연산 하나 단위로 전파하고 정착시키고 커밋합니다. 레코드·노드·배달 같은 엣지는 이 모듈 밖에 있습니다.

## Structure

- `types/`: 상태 `Form`(발생 표 `OccurrenceTable`과 폼 수준 상태 `FormLevelState`, 열마다 종류를 문서화), `Graph`, `Aside`, `Instrument`
- `constants/`: 출현 종류, 허용 종류 비트, 노드 타입, 저널 항목 종류, 빈 값
- `utils/`: 주제별 공용 기관 — `values`, `cells`, `queue`, `journal`, `readings`, `address`, `instances`, `install`, `presence`, `errors`
- `graph/`: 컴파일된 그래프의 완성(`finalize`: 독자, 생산 컨테이너, 랭크, 루프)
- `solve/`: 검증·평가·저장, 랭크 순 전파, 루프 실행
- `react/`: 첫 Solve 뒤의 반응(대기 관계에 따른 기본값, 주입 층)
- `commit/`: 커밋 규칙, 조상 출력, 게시와 통지, 예산 오류의 체크포인트 선택
- `operation/`: 입력 종류마다 파일 하나(write, merge, load, resetSubtree, setContext, insertItem, removeItem, clearItems, runBatch), 정착(`settle`), 첫 연산 이전의 상태(`allocateForm`), 마운트(`createForm`), 로드가 아닌 첫 연산의 마무리(`settleFirst`), 첫 연산 뒤 전체 해의 게시(`publishSolved`, `createForm`과 `settleFirst`가 부름)

## Conventions

- 모든 함수는 상태를 `form` 인자로 받습니다. 모듈 수준 상태는 없습니다.
- 커밋 전에 되돌릴 수 있어야 하는 영속 쓰기는 저널에 남깁니다. 컨테이너 출력의 엔진 사본인 `twin`은 커밋과 첫 게시에서 갱신하는 규칙 상태입니다. 할당과 재사용에서는 `null`을 둡니다. 상세 불변식은 [DETAIL.md](DETAIL.md)에 있습니다.
- 출현 종류(잎, 게이트, 루프 멤버)마다 따로 두지 않고 stale 판정·평가·저장을 하나씩만 둡니다.

## Boundaries

### Always do

- `operation`만 `solve`, `react`, `commit`을 부르고, 그 `index.ts`를 거쳐 부릅니다.
- `graph`, `solve`, `react`, `commit`은 `utils`, `constants`, `types`만 가져옵니다. `utils`는 `utils`, `constants`, `types`만 가져옵니다.
- `react`는 `propagate`를 인자로 받습니다. `solve`와 `react`는 서로를 가져오지 않습니다.
- `Form`에 필드를 더할 때는 그 종류(stamp, 중복 제거 표지, 규칙 상태, 연산 scratch, 인스턴스 구조)를 문서 주석에 적습니다.

### Ask first

- 최상위 `index.ts`의 export를 넓히거나 그룹 사이 가져오기 규칙을 바꾸려는 경우
- 종류가 다섯 중 어느 것도 아닌 상태를 더하려는 경우

### Never do

- 표현식을 이 모듈에서 컴파일하지 않습니다(`new Function` 없음). 식은 그래프의 `formula`로 이미 컴파일되어 들어옵니다.
- 데이터에 어떤 성질이 있을 때만 꺼지는 지름길을 두지 않습니다.
- 되돌리기나 체크포인트 선택에 필요한 영속 쓰기를 저널 밖에 두지 않습니다.

## Dependencies

- 그래프는 호출자가 컴파일하고 `finalize`를 거쳐 넘깁니다(제품에서는 Blueprint, 검사 하네스에서는 원시 스키마 컴파일러).
- 상세 메커니즘과 불변식: [DETAIL.md](DETAIL.md)
