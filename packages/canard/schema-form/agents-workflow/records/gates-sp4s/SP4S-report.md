시작 14:31 · 종료 14:56 [run]
[run/read] 호스트 회귀는 보관한 이름 목록의 `payload_1`이 `payload_0`으로 바뀌었습니다. 구 `patchRecordChildren.ts:23,29–37`가 게시된 조회 객체를 직접 수정했습니다. 재현 (original evidence: out/sp4s-before-tests.log)
[run/read] 숫자 준비 회귀는 보관한 `2,3,kind,__proto__`에 `1,2,kind,__proto__`가 나타났습니다. 구 `updateLookupOrder.ts:16`도 게시된 순서를 갱신했습니다. 새 게시본은 읽힌 키·값 배열을 보존합니다.
[run] 두 테스트 포함 6/6이 통과했고 값·키 배열 공유 변이는 각각 실패했습니다. 원복 후 전체/증분 7,501경계, GA 2,146장면 차이 0, 오라클 180/180입니다. 대조 (original evidence: out/sp4s-projection.log)
[run] 같은 조건에서 재계측한 기준본 대비 최대 +0.639%와 폭 검사 통과입니다. 게이트 2,255,698/3,102,900/7,069,535, oneOf 1,454,667/1,878,898/3,890,228이며 지정 고정 기준은 최대 +1.884%로 미달했습니다. 계측 (original evidence: out/sp4s-parity.log)
[read/run] `buildReading.ts`의 9줄 보조 함수를 `buildReading/readLiveChildren.ts`로 옮겼습니다. 파일 예산 1→0, ESLint·과다 분기·중복·import 위반·순환·무효 인용 각 0입니다. 품질 (original evidence: out/sp4s-quality.log)
[run] 상시 46/46은 개별 합산입니다. 단일 상시 실행과 전체 스위트는 마감에 미완료였고 br9 대조는 남았습니다. 두 tsconfig와 ownCopy는 통과했습니다. 상시 (original evidence: out/sp4s-standing-tally.log)
- `settle/publish/utils/record/patchRecordChildren.ts`
- `settle/publish/utils/record/patchRecordChildren/childLookupSnapshots.ts`
- `settle/publish/utils/record/patchRecordChildren/copyChildLookup.ts`
- `settle/publish/utils/record/patchRecordChildren/writeChildLookup.ts`
- `settle/publish/utils/record/patchRecordChildren/updateLookupOrder.ts`
- `settle/publish/utils/record/patchRecordChildren/updateLookupOrder/installChildLookup.ts`
- `settle/publish/utils/outcome/steps/linkOutcomeChildren.ts`
- `settle/propagation/engine/utils/createPropagationEngine/utils/buildReading.ts`
- `settle/propagation/engine/utils/createPropagationEngine/utils/buildReading/readLiveChildren.ts`
- `harness/sp4/checkFullProjections.mts`
- `harness/sp4/checkRecordSnapshots.mts`
- `harness/sp4/projectionCheckHook.mjs`
- `harness/instr-base.txt` 사본 라벨
