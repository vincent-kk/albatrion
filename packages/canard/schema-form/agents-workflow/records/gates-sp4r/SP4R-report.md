시작 13:21 · 종료 13:44 [run]
[run] `diff2 union 1`에서 `buildOutput.ts:62`가 `/second/shared`의 앞 자리를 비열거로 예약한 뒤 `setOwnKey.ts:11`의 대입이 뒤 자리의 실제 값을 그 속성에 넣었습니다. `copyTwin.ts:9`의 스프레드에서 해당 키가 빠졌습니다. 재현 (original evidence: out/sp4r-red.log)
[read] MODEL 140 “A live branch composes its live children's outputs and omits absent object properties.” `buildOutput.ts:79–82`는 한 자리를 공유해 읽는 이름에만 예약을 둡니다. `hasOutputKey`는 자체 열거 키로 게시 여부를 판정합니다.
[read] twin 독자는 `refreshTwin`, `needsFullBuild`(자리 확인), `patchTwin`(게시 여부), `copyTwin`, `rebuildOutputs/isSameOutput`, `publishSolved`, `outputTwins.test.ts`입니다. 롤백과 진단 복원은 사본을 읽지 않고 잘라내거나 지웁니다.
[read] 구 경로 `core-m1/engine.ts:80`과 `scratch/diff-ref.mts`, `diff-types.mts`는 게시값을 읽습니다. 컴파일러가 독립된 같은 이름의 자리를 추가하는 곳은 `compileSchemaGraph.ts:463–464`입니다.
[run] 고정 기록과 다른 줄은 final2 24, finalc 16, finalc2 8입니다. 48/48 복구했고 문맥을 포함한 재실행 56/56줄이 바이트 단위로 일치했습니다. 대조 (original evidence: out/sp4r-exact.log)
[run] 추가 상시 검사 두 건은 diff2 7초, diff-types 4초였습니다. 핀포인트 (original evidence: out/sp4r-pair-standing/oldPlacementDifferentials.log)
[run] 전체 상시 검사에서 게이트 2,213,995/3,050,413/6,998,042, oneOf 1,428,224/1,846,516/3,845,824였습니다. SP4 대비 6/6셀 ±1%, 최대 절대 편차 0.3832%입니다. 비교 (original evidence: out/sp4r-width-parity-standing.log)
[run] 독립 실행은 게이트 2,228,482/3,058,340/7,012,288, oneOf 1,439,662/1,855,154/3,862,204로 6/6셀 ±1%였습니다. 비교 (original evidence: out/sp4r-width-parity.log)
[run] GA 계약 2,146장면·7,512끝점 차이 0, 오라클 180/180입니다. 전체/증분 7,501경계에서 출력과 자식 목록·레코드 자식, 미변경 참조가 일치합니다. 판정 (original evidence: out/sp4r-projection.log)
[run] 상시 검사 46/46, 두 tsconfig 오류 0, ownCopy 통과입니다. ESLint·20분기 초과·중복·import 위반·순환·무효 인용 각각 0→0입니다. 상시 (original evidence: out/sp4r-standing-final.log) · 품질 (original evidence: out/sp4r-quality-final.log) · 사본 (original evidence: out/sp4r-ownCopy.log)
**변경 파일 [read]** SP4 대비 자동 경로 재지정을 제외했습니다.
- `settle/propagation/utils/readings/buildOutput.ts`
- `settle/propagation/utils/values/hasOutputKey.ts`
- `settle/propagation/commit/utils/refreshTwin/patchTwin.ts`
- `harness/oldPlacementDifferentials.sh`
- `harness/standingChecks.sh`
- `harness/instr-base.txt` 사본 라벨
[read] SP5 지정 파일은 그대로입니다. SP5 반영은 아직 하지 않았습니다.
