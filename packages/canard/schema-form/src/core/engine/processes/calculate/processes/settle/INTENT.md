# settle — 정적 그래프 위의 형상 전파 코어

## Purpose

컴파일된 정적 그래프 위에서 한 폼의 상태(원본, 읽기, 비교 키, 생존, 게시값)를 연산 하나 단위로 전파하고 정착시키고 커밋합니다. 레코드·노드·배달 같은 엣지는 이 모듈 밖에 있습니다.

## Conventions

- 모든 함수는 상태를 `state` 인자로 받습니다. 모듈 수준 상태는 바뀐 자식 자리를 게시 단계에 넘기는 `childRefEdits` 하나뿐입니다.
- 커밋 전에 되돌릴 수 있어야 하는 영속 쓰기는 저널에 남깁니다. 컨테이너 출력의 엔진 사본인 `twin`은 `repairOutput`만 고치는 규칙 상태이며, 버린 입력이 고친 것은 `null`로 둡니다. 상세 불변식은 [DETAIL.md](DETAIL.md)에 있습니다.
- 정착의 순서와 규칙의 실행은 `wave` 한 곳에 둡니다. 출현 종류나 선언 모양마다 다른 반복을 두지 않습니다.

## Boundaries

### Always do

- `operate`만 `wave`, `commit`, `collect`를 부르고, 그 `index.ts`를 거쳐 부릅니다.
- 그 밖의 폴더는 `utils`, `constants`와 `calculate/structures`의 `contract`, `graph`, `state`만 가져옵니다.
- `State`에 필드를 더할 때는 그 종류(stamp, 중복 제거 표지, 규칙 상태, 연산 scratch, 인스턴스 구조)를 문서 주석에 적습니다.

### Ask first

- 최상위 `index.ts`의 export를 넓히거나 그룹 사이 가져오기 규칙을 바꾸려는 경우
- 종류가 다섯 중 어느 것도 아닌 상태를 더하려는 경우

### Never do

- 표현식을 이 모듈에서 컴파일하지 않습니다(`new Function` 없음). 식은 그래프의 `formula`로 이미 컴파일되어 들어옵니다.
- 데이터에 어떤 성질이 있을 때만 꺼지는 지름길을 두지 않습니다.
- 입력을 버릴 때 되돌려야 하는 영속 쓰기를 저널과 `captureInputEntry` 밖에 두지 않습니다.
- 입력 하나의 기록을 `closeInput` 밖에서 비우지 않습니다. 한 파동이나 배치 단계의 목록은 읽는 쪽이 그 단계에서 비웁니다.

## Dependencies

- 청사진 어댑터의 선언 입력은 작성 위치와 읽기 좌표를 보존하므로 전파 코어가 원시 스키마나 레코드를 해석할 필요가 없습니다.
- 상세 메커니즘과 불변식: [DETAIL.md](DETAIL.md)
