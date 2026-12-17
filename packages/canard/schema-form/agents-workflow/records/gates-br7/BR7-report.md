시작 07:55 · 종료 08:32
# BR7

- **read** SP3의 `cmp finalc DIFFERS` 한 줄은 브리프의 지시대로 착수 조건으로 처리했습니다.
- **run** 시드 23의 최초 차이는 184번 `reset('/rows/0')`입니다. 계약 행은 `{doubled:2}`, 기존 참조 행은 `{doubled:2,n:1,on:false}`였습니다. 150번 로드 후 152번이 원본 행을 복원했고, 153번 `merge({open:false,rows:[]})`가 길이를 0으로 줄여 슬롯을 끝냈습니다. 156번의 새 행에 기존 참조가 로드 원본을 붙였고, 178번 컨텍스트 전환 뒤 행이 보였습니다. 이동, 타입 교체, 배열 자체의 이탈 대체는 없었습니다. 재생 (original evidence: out/br7-capture.jsonl)
- **run** 최소 형태는 `open:boolean`과 `rows:number[]`(active `/open === true`)입니다. `load({open:true,rows:[1]}) → merge({open:false,rows:[]}) → merge({open:true,rows:[2]}) → reset('/rows/0')`. 닫기나 길이 축소를 각각 빼면 두 경로의 결과가 일치합니다. 축소 관측 (original evidence: out/br7-reduce.jsonl)

| 수정 전 실측 | 계약 | 제품 훅 끔 | 기존 참조 |
| --- | --- | --- | --- |
| 배열이 계속 보임, 직접 쓰기 두 번 뒤 리셋 | `[null]` | `[null]` | `[null]` |
| 숨김·축소와 복귀·재생성을 두 루트 병합으로 적용한 뒤 리셋 | `[null]` | `[null]` | `[1]` |
| 닫힌 배열에 직접 두 번 쓰고 열어서 리셋 | `[1]` | `[1]` | `[1]` |

- **run** 세 번째의 직접 노드 쓰기는 두 공개 경로에서 `DETACHED_NODE_WRITE`로 거부되어 다시 열 때도 `[1]`입니다. 기존 참조에 원시 경로 쓰기를 넘기면 다시 열 때 `[2]`, 리셋 뒤 `[1]`입니다. 새 장면의 직접 노드 쓰기는 참조의 `setHeld`로 같은 수명을 지정하고 경고를 대조합니다. 계약 (original evidence: out/br7-three-contract.jsonl) · 제품 (original evidence: out/br7-three-product.jsonl)

## JUDGE CHANGE

- **read/run** 기존 `judge/ref-gates/files/settleInput/resizeArrayOrigins.ts:58–62`가 숨은 배열을 건너뛰어 원본 정렬에 길이 0을 기록하지 않았습니다. 재생성 시 이전 인덱스 0을 전달해 `alignArrayOrigins.ts:22–23,44–49`가 로드 원본을 복구했습니다. B1부터 해당 참조 파일은 동일했고 전체 시드 23은 B6부터 계약 경로에서 차이가 나타났습니다. B6 (original evidence: out/br7-b6-seed23.log)
- **read/run** MODEL 86·411과 decisions.md 71·79에 따라 `resizeArrayOrigins.ts:53–68`에서 게시 여부와 무관하게 설치 길이의 교집합만 원본을 잇도록 수정했습니다. 새 ID로 이동한 중첩 배열의 원본은 이미 옮겨진 정렬에서 이어받습니다. 기존 참조 로더가 교체 파일을 연결합니다.
- **run** 장면 5개와 검증 10개를 추가했고 코퍼스 핀은 8,756 → 8,779입니다. `skip-hidden-original-alignment` 변이에 `hidden-refill`이 `[1]`을 관측해 종료 1이 됐으며 원본 바이트를 복원했습니다. 계약·참조에 별도 입력 복사본을 전달한 뒤에도 전체 GA 기록은 바이트 단위로 일치했습니다. 변이 (original evidence: out/br7-mutation-final.log)
- **run** 최종 게이트 시드 1–96 모두 계약 경로, 5,197,040개 관측에서 차이 0입니다. 기존 시드 23·26·61·80의 차이 116·9·11·59건이 모두 0이 됐습니다. 같은 참조 원본 정렬 수리로 해소됐습니다. `tier2.sh`에 9–32 호출을 추가했고 스크립트 구문을 검사했습니다. 1–32 (original evidence: out/br7-final-seeds-1-32.log) · 33–64 (original evidence: out/br7-final-seeds-33-64.log) · 65–96 (original evidence: out/br7-final-seeds-65-96.log)
- **run** GA 전체 2,561장면·8,779끝점, 계약 2,146장면·7,512끝점 차이 0, 오라클 180/180입니다. 제품 거부는 terminal 400, injectTo 11, ref 4이며 제품 차이 26끝점은 SP3와 같습니다. 경계 5 종료 0, 경로 누락과 오거부 0입니다. GA (original evidence: out/br7-final-ga.log) · 경계 (original evidence: out/br7-final-boundary.log)
- **run** 상시 검사 41/41입니다. SP3 대비 7개 퇴역 명령어 비율의 최대는 1.0034이고 방문 함수 추가는 0입니다. 주입 시드 1–8 차이 0, `runa`·`runarr` 1–8 차이 0이며 배열은 시드마다 core 7/product 0입니다. `diff-types` 12모드·`diff-rec`·`diff-inj` 112회 모두 차이 0입니다. 상시 검사 (original evidence: out/br7-final-standing.log) · 차등 (original evidence: out/br7-raw-suite.log) · 재시도 (original evidence: out/br7-raw-retry.log)
- **run** BR4 증인 28개 결과와 경로가 일치합니다. 27개 통과와 95번의 기존 실패입니다. `refusals.sh br7`의 시험 225개와 폼 381개의 경로 및 모든 거부 계수 차이는 0입니다. 경로 대조 (original evidence: out/br7-witness-route-compare.log) · 거부 집계 (original evidence: out/br7-refusals.txt)
- **run** 저장소의 대상 파일 180개·시험 1,026개는 SP3와 상태가 같습니다. 939 통과·87 기존 실패이며 신규 통과와 실패는 각각 0입니다. 지정된 배열 13파일·97시험은 86 통과·11 기존 실패로 일치합니다.
- **run** 참조 시험 122파일·835개에서 831 통과, 기존 실패 4개입니다. 수정 전 참조 교체 파일로 `departureSettingsByField` 1건, `publishedUpdaterValue` 1건, `slotOriginals` 이탈 교체 2건의 같은 실패를 재현했습니다. 튜플 템플릿 간 이동 원본 시험은 최종 수정에서 통과합니다. 최종 (original evidence: out/br7-final-reference-tests.log) · 수정 전 증인 (original evidence: out/br7-before-reference-witnesses.log)
- **run** 두 tsconfig 오류 0, 계약 프레임 2/2, `ownCopy` 통과입니다. `settle/` 전체가 SP3와 바이트 단위로 같아 `blueprintInput/`과 `types/engineContract/`도 일치합니다.
- **run/read** `quality.sh`의 이름별 계측 행과 ESLint·중복·import·MODEL 인용 결과가 SP3와 일치합니다. 파일 701 → 701, 줄 20,677 → 20,677, 함수 699 → 699, 분기 3,893 → 3,893, 15분기 이상 함수 45 → 45입니다. 두 tsc 오류, 20분기 초과 함수, 중복, import 위반·순환, 무효 인용은 각각 0 → 0입니다. 품질 로그 (original evidence: out/br7-quality.log)
- **not done yet** 기존 참조 시험 실패 4건은 이 단위의 수정에서 다루지 않았습니다. 빌더 규칙에 따라 `tier2.sh` 전체 대신 지정된 개별 검사를 실행했습니다.
