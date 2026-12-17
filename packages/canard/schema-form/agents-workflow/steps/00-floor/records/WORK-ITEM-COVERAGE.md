# 작업 항목별 테스트 근거

01~05 단계의 작업 항목마다 동작을 지켜보는 테스트와 빈틈입니다. 빈틈은 해당 단계가 기능을 열기 전에 채웁니다. 경로와 통과/실패 수는 [엔진 폴더 배치](../ENGINE-LAYOUT.md)를 적용하기 전의 값이므로, 쓸 때 지금 위치와 결과를 다시 확인합니다.

S는 `settle`, P는 `settle/propagation`, G는 `settle/propagation/graph/utils/compileFormInput/utils`입니다. 소스 영역은 01~05 README와 현재 트리에서 찾은 예상 변경 범위입니다. 실행 파일과 수치는 아래 표에서 모두 **포함**된 파일의 전체 통과/실패 수입니다. 제목·소스·작업 설명으로 연결한 가장 가까운 근거이며, 한 파일의 통과 수가 그 작업의 인수 조건을 전부 충족했다는 뜻은 아닙니다.

`step-reference`의 참조 판정만 통과한 상태와 실제 `engine-readings` 통과를 구별해야 합니다. 예컨대 GB7의 strategySelection.transitions는 참조 32건은 통과했지만 엔진 27건은 모두 실패했습니다. 거부로 중단된 사례는 목표 동작의 증거가 없습니다. 미지원 기능을 열기 전에 표의 빈틈을 무표시 사례나 독립 장면 검사로 채우고 해당 변이가 실패하는지 확인해야 합니다. 04에는 순서가 확정된 별도 코드 변경 목록이 없어 품질 기준을 한 행으로 묶었습니다.

| Step | Areas | Included(P/F) | Gap |
|---|---|---|---|
| 01 GB1 템플릿 횡단 순위 | P/graph, P/solve | `settle/__tests__/activeAliases.round-three.9.test.ts` 1/0<br>`settle/__tests__/settle.array-declarations.test.ts` 5/6 | 길이 2→3→2와 push 직후 플래그를 GB1 장면에서 확인 |
| 01 GB2 자기 항목 선택 | G/compileSelectionField, P/solve | `__tests__/gate-binding-oracle/gateBindingOracle.directed.test.ts` 11/1<br>`settle/__tests__/settle.gated-rows-inactive-values.test.ts` 18/3 | 두 번째 하차 행의 종류와 코드가 갈리는 GB2 장면 추가 |
| 01 GB3 위치 스칼라 | G/resolveRead, P/utils/positions, P/solve | `settle/__tests__/derive.array-declarations.test.ts` 3/1<br>`__tests__/step-reference/tupleTemplateMoves.test.ts` 6/0<br>`__tests__/step-reference/engine-readings/tupleTemplateMoves.test.ts` 0/6 | 동일·교차 배열과 중첩 이동, 이전 등록 해제 확인 |
| 01 GB4 위치 컨테이너 | G/resolveRead, P/utils/readings, P/solve | `__tests__/step-reference/formOutputReaders.test.ts` 3/0<br>`settle/__tests__/operationArrayEntry.test.ts` 2/3 | 빈 객체·null·길이 불변 수수료와 미선언 키를 별도 대조 |
| 01 GB5 순환 체크포인트 | P/solve, P/commit, P/utils/journal, P/engine, S/publish | `__tests__/step-reference/layoutLoopReach.test.ts` 8/0<br>`settle/__tests__/readings/scheduleEquivalence.test.ts` 0/14<br>`settle/__tests__/operationDirectEntry.test.ts` 2/0 | 화물 정지·동일 핸들 복귀와 65번째 시도 거부는 GB5 장면으로 확인 |
| 01 GB6 위치 피드백 | P/utils/positions, P/solve | `__tests__/step-reference/layoutLoopReach.test.ts` 8/0<br>`settle/__tests__/settle.requirements-termination.test.ts` 1/8 | 정확한 −9→7→11→−9 증거 부족. GB6 위치 변경과 인덱스 0만 참가하는 사례 필요 |
| 01 GB7 전략 전환 | G/compileSelectionField, P/solve, P/engine | `__tests__/step-reference/strategySelection.transitions.test.ts` 32/0<br>`__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts` 0/27<br>`settle/__tests__/operations/strategyOpeningRollback.test.ts` 0/2 | 빈 note와 재개방 기본값, 한 연산 내 왕복을 대조 |
| 01 GB8 핸들러 연결 | G, P/react | `__tests__/step-reference/settlementSequence.test.ts` 11/0<br>`__tests__/step-reference/engine-readings/fieldTypeLifetime.test.ts` 10/8<br>`__tests__/step-reference/liveRuleAttachment.test.ts` 1/0<br>`__tests__/step-reference/engine-readings/liveRuleAttachment.test.ts` 0/1 | SKU 재연결 및 체크포인트를 GB8 장면과 비교 |
| 02.1 단독·조합 거부 | S/entries, G | `settle/__tests__/operationMountEntry.test.ts` 1/0<br>`settle/__tests__/settle.array-recursion.test.ts` 3/0<br>`settle/__tests__/settle.recursive-gate.test.ts` 0/1 | 장면 판정의 주입 11개·참조 4개 거부명을 별도 고정 |
| 02.2 GI·GR·GIR 판정 | G, S/entries | `blueprint/__tests__/blueprint.recursive-gates.test.ts` 2/0<br>`__tests__/step-reference/engine-readings/injectionTargetAvailability.test.ts` 14/0 | 조합 전체와 첫 거부명 순서는 admission-one 및 장면 판정 필요 |
| 02.3 역간선과 셸 순위 | P/graph, P/utils/instances | `settle/propagation/utils/instances/expandPropertyRegion/__tests__/switchRegion.test.ts` 1/0<br>`__tests__/step-reference/recursivePropertyOrder.test.ts` 1/0 | 스택·힙 순서와 미사용 기능 비용 0은 별도 계측 |
| 02.4 조건부 주입 | G, P/react, P/commit | `__tests__/step-reference/settlementSequence.test.ts` 11/0<br>`__tests__/step-reference/liveRuleAttachment.test.ts` 1/0<br>`__tests__/step-reference/engine-readings/liveRuleAttachment.test.ts` 0/1<br>`settle/__tests__/derive.injectTo.test.ts` 8/5<br>`settle/__tests__/operationDirectEntry.test.ts` 2/0 | 기본값 뒤 공통 스냅샷 및 실패 후 GI 상태를 GB8로 대조 |
| 02.5 조건부 재귀 | G, P/utils/install, P/solve | `settle/__tests__/settle.recursive-gate.test.ts` 0/1<br>`blueprint/__tests__/blueprint.recursion-gated-branch.test.ts` 1/0<br>`__tests__/step-reference/mixedRecursiveFrontier.test.ts` 1/0 | 공급 깊이와 GIR 조합은 limits + 장면 판정 필요 |
| 03.1 오버레이 | blueprint/effectiveSchema, G, S/publish | `blueprint/buildNodes/__tests__/gatedOverlayKinds.test.ts` 8/0<br>`settle/publish/__tests__/effectiveSchemaPublication.test.ts` 1/0 | 참조 옆 옵션 순서와 게시 이유를 확인 |
| 03.2 가상 그룹 | blueprint/buildNodes, P/react, S/publish | `blueprint/buildNodes/__tests__/virtualMemberDefaults.test.ts` 6/0<br>`settle/__tests__/settle.virtual-write.test.ts` 0/11<br>`__tests__/step-reference/virtualGroups.test.ts` 3/0 | 축소 계약에서 금지한 각 키의 작성 오류와 그룹 감시를 별도로 고정 |
| 03.3 고정 terminal | G, P/operation, P/engine | `__tests__/step-reference/terminalContainers.test.ts` 5/0<br>`__tests__/step-reference/engine-readings/terminalContainers.test.ts` 0/5<br>`__tests__/step-reference/engine-readings/terminalArrayVerbs.test.ts` 1/1 | 생성 거부 해제 뒤 연산·초기화·수명까지 통과해야 함 |
| 03.4 주소 제어 | S/blueprintInput, G, S/publish | `settle/__tests__/derive.injectTo.test.ts` 8/5<br>`settle/__tests__/derive.array-declarations.test.ts` 3/1 | 직접 선언과 fields 동시 지정 우선순위 확인 |
| 03.5 생략 옵션 | behaviors/arrayBehavior, P/utils/readings, G | `behaviors/arrayBehavior/__tests__/array.trailing-empty-projection.test.ts` 3/0<br>`__tests__/gate-binding.fixed-start.test.ts` 0/5<br>`settle/__tests__/settle.array-carryover.test.ts` 2/3 | 두 true 옵션의 투영과 실제 설치 범위를 분리 대조 |
| 03.6 공용체 | G, P/operation, P/solve | `settle/__tests__/operations/branchUnionComposition.test.ts` 0/3<br>`settle/__tests__/operations/branchUnionSequence.test.ts` 0/6 | 좁히기 뒤 저장 원본·수명·선택 확인 |
| 03.7 파생 컨테이너 | G, P/solve, P/commit | `settle/__tests__/derive.fragment-array-derived.test.ts` 0/11<br>`__tests__/step-reference/defaultsAndWriteBaselines.test.ts` 16/0 | derivedItemRoot와 도달 예산 별도 확인 |
| 03.8 감시 | G, P/utils/positions, S/publish | `settle/__tests__/settle.watch-values-after-remove.test.ts` 0/1<br>`__tests__/step-reference/watchDependencies.test.ts` 3/0<br>`__tests__/step-reference/engine-readings/watchDependencies.test.ts` 0/3 | 가상 그룹 자체 감시 증거 부족. 이동·재연결 테스트 추가 |
| 03.9 nullable 객체 | G, P/operation | `behaviors/__tests__/nullableBranch.null-load.test.ts` 0/5<br>`__tests__/step-reference/nullAncestorInjection.test.ts` 1/0 | null에서 자식 복귀 시 원본 비교 |
| 03.10 nullable 배열 | G, P/operation | `behaviors/__tests__/nullableBranch.null-load.test.ts` 0/5 | null→목록의 소속 전환 검증 추가 |
| 03.11 prefix 전용 튜플 | G, P/utils/instances | `__tests__/step-reference/engine-readings/untemplatedTupleTail.test.ts` 0/2<br>`__tests__/step-reference/tupleTemplateMoves.test.ts` 6/0<br>`__tests__/step-reference/engine-readings/tupleTemplateMoves.test.ts` 0/6 | 재등장 기본값 및 템플릿 없는 꼬리 확인 |
| 03.12 나머지 거부 | G, S/entries | `__tests__/itemless-declarations.fallback.test.ts` 11/13<br>`__tests__/itemless-declarations.observations.test.ts` 0/21 | 실제 공개 진입점의 성공과 첫 거부 재집계 필요 |
| 04 분기·중복·상태·인용 검토 | engine 전체, G와 P/react 중심 | 없음 | 독립 품질 작업. 기능 검사는 대체 불가. 품질 도구와 소스 인벤토리로 판정 |
| 05.1 도달 범위별 증가율 | P/solve, P/operation, P/commit | `settle/__tests__/settle.delivery-watch-index.test.ts` 0/6 | 4폭 호출 계수와 scaling 필요 |
| 05.2 일반 로드의 추가 방문 | S/blueprintInput, G, P/solve, P/operation, P/engine | `settle/__tests__/operationMountEntry.test.ts` 1/0 | 9개 방문을 SP5와 비교하는 상시 검사 필요 |
| 05.3 쌍 복사·동일성 | P/commit | `settle/propagation/operation/utils/__tests__/outputTwins.test.ts` 6/0<br>`settle/publish/__tests__/effectiveSchemaPublication.test.ts` 1/0 | leaf-write 256 단독 명령어 측정 필요 |
| 05.4 배열 고정비·초기 판정 | G, P/react, P/operation | `settle/__tests__/engineContract.frame-arrays.test.ts` 1/0<br>`settle/__tests__/settle.scalar-default-fill.test.ts` 1/0 | 18개 번들 비교와 첫 판정·기본값 할당 계측 필요 |
| 05.5 문맥·기본값 시간 | P/operation, P/react | `settle/__tests__/operationGeneratedContexts.test.ts` 0/1<br>`settle/__tests__/settle.scalar-default-fill.test.ts` 1/0 | context-change 256, load-defaults 1024 교대 측정 필요 |
| 05.6 재구축 전 대비 시간·메모리 | engine 전체 | `settle/__tests__/engineContract.frame.test.ts` 1/0<br>`record/__tests__/record.test.ts` 9/0 | 별도 번들 대조·장기 보유 메모리 측정 필요 |
