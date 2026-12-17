# 브랜치 밖 단계 엔진 재구축 기록



이 작업은 브랜치 밖 복사본에서 진행했습니다. 당시 작업의 이력은 이 문서와 연결된 단위별 보고서에 둡니다. 복사본을 새 커밋 이력으로 재현하지 않습니다.



확인할 수 있는 부모 사본과 작업 순서를 기록합니다. 부모가 명시되지 않은 경우 폴더 생성 시각과 같은 상대 경로의 파일 해시 비교를 구분합니다. 생성 시각과 해시 유사성은 부모 관계를 확정하는 증거가 아닙니다.



## 핵심 경계



코어와 계약 작업은 `core-m1`과 `contract-c1`에서 시작해 `pay-1`에 합쳤습니다. 마운트 수리를 `mount-merge`에 모았고, 그 사본에서 `arr-0`을 시작했습니다. 배열 작업은 병합 사본을 거쳐 `arr-merge15`에서 마쳤습니다.



조건 전반부는 `gates-g0 → gates-u1 → gates-b1`에서 시작했습니다. B1에서 조건과 주입·재귀의 작업이 갈라졌으며, 두 경로를 `gates-ml`에 합쳤습니다. 수리와 속도 작업 뒤 채택한 완료본은 `gates-sp4s`입니다. `gates-sp5`는 SP4에서 갈라진 속도 실험입니다.



SP4S 최종 검사에서 13개 판정 행이 통과했고 상시 46/46과 차등 5/5를 기록했습니다. 전체 테스트에서 새 경로만 실패한 377건을 분류했습니다. 시드 1–96은 SP4R에서, 1–32는 SP4S에서 실행했습니다. 최종 판정표



## 사본별 작업과 검증



### core-q1



기존 계산 모델을 비교할 수 있도록 코어의 초기 시험 사본을 만들었습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### core-q2



계산부를 제품 경계에서 분리하기 전에 초기 코어 검사를 이어 갔습니다.

기록에서 확인되는 부모 또는 합류 사본은 `core-q1`입니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### contract-c1



라우터와 코어가 공유할 입력과 관측 계약을 마련해 제품 구조와 독립적으로 계산 결과를 판정했습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### core-m1



코어 계산을 전파 모듈로 정리하고 값, 배치, 순환, 주입 및 형식별 차등 검사를 유지했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `core-q2`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “propagation/commit/utils/: applyCommitRules 88, patchOutput 53, resolveAsides 27, selectCheckpoint 36”

modules-1-report.md



### pay-1



코어와 C1 계약을 합쳐 일반 폼을 연결했습니다. 마운트에서 형제 전체를 반복 순회하는 비용을 찾아 후속 단위로 넘겼습니다.

기록에서 확인되는 부모 또는 합류 사본은 `core-m1 + contract-c1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “C5 (run, probe-5 harness driver6b against the earlier-engine bundle, 1 warm-up + 5 rounds, w from probe-5c's report, gate 1.06): out/c5-run2.log on the final code. FAIL in 7 of 18 cells.”

payment-1-report.md



### pay-1b



일반 연산의 게시와 전달을 대조하고 중복 읽기와 비교 범위를 좁혔습니다.

기록에서 확인되는 부모 또는 합류 사본은 `pay-1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Code: $OUTSIDE/pay-1b/ (a copy of pay-1; the absolute path step-engine/pay-1 was rewritten to pay-1b in 109 script files, so no run reads pay-1). "run" = executed here; "reading" = read only.”

payment-1b-report.md



### fill-1



마운트 기본값 준비 경로를 분리해 이후 비용 검사가 같은 계약 입력을 받도록 했습니다.

이전 사본 가운데 `pay-1b`(268/283개 해시 일치), `pay-1`(233/284개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### pay-1c



마운트 로드와 리프 쓰기를 분리 계측하고 사전 형태인 루트 객체의 갱신 비용을 찾았습니다.

기록에서 확인되는 부모 또는 합류 사본은 `fill-1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Code: $OUTSIDE/pay-1c/ (copy of fill-1; step-engine/fill-1 rewritten to pay-1c in 111 files, and rund.sh's own-process filter). "run" = executed here; "reading" = read only. Scratch: pay-1c/scratch1c/ (scripts, backups), pay-1c/out/p1c-* and t2c-*, t3c-*.”

payment-1c-report.md



### mount-b



일반 마운트의 중복 작업을 줄인 후보입니다. 페이먼트 1C와 호출 수 및 벽시계 셀을 대조했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `pay-1c`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Not run: the conformance selection comparison, harness/imports.mjs (covers propagation only), any time cell. Noticed: __name (tsx keep-names) allocates about 280 bytes per field in describeEdge under tsx; a production bundle may not have it.”

mount-cost-B-report.md



### mount-c



선언과 초기 마운트 초기화의 비용을 줄이는 별도 후보입니다. 큰 폭에서 호출 수의 기울기를 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `pay-1c`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Code: $OUTSIDE/mount-c/ (copy of pay-1c; step-engine/pay-1c rewritten to step-engine/mount-c in 117 files, listed in mount-c/repath.list). Scratch: mount-c/scratchC/ (checks.sh, alloc.mts, out/, backup/propagation.before).”

mount-cost-C-report.md



### mount-e



첫 마운트의 E 후보를 분리해 기본값 경로의 비용을 검증했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `pay-1c`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Trial (run, reverted): without the two sorts (engine order), runa 0 disagreements and the same 130/131 tests; not adopted, since no promise covers it.”

mount-cost-E-report.md



### mount-merge



마운트 세 후보의 채택 항목을 합쳤습니다. 이 사본이 배열 도입 전 속도와 호출 수의 비교 분모가 됐습니다.

기록에서 확인되는 부모 또는 합류 사본은 `mount-b + mount-c + mount-e`입니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-0



배열 동사, 원본, 배치 및 위치 규칙을 구현 전에 계약 타입에 고정했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `mount-merge`입니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-1



배열 동사와 엔진 진입점에서 첫 번째 변경을 분리했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-0`입니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-2



배열 계약 아래에서 두 번째 구현 단위를 병행했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-0`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Copy: step-engine/arr-2 (cp -RP of arr-0; node_modules a symlink; step-engine/arr-0 rewritten in 118 files, 0 left). Scratch: arr-2/scratch2/ (backups publish.before, entries.before; logs; check script arrayOutcome.mjs).”

payment-2-A2-report.md



### arr-b



설계 입력에서 배열을 계약 형태로 넘기는 바인딩을 적용했습니다.

이전 사본 가운데 `arr-0`(285/292개 해시 일치), `mount-merge`(283/292개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작: 09:06 KST (run: date '+%H:%M')”

payment-2-B1-report.md



### arr-merge



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-1`(301/339개 해시 일치), `arr-2`(284/339개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-ru



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge`(335/341개 해시 일치), `arr-1`(298/341개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 22:47. Stop (cap 45 minutes) 23:32. Ended 22:56 (by date). Copy: step-engine/arr-ru (cp -RP of arr-merge, node_modules a symlink, every step-engine/arr-merge path rewritten, 0 left). "Run" = executed; "read" = code read only.”

payment-2-RU-report.md payment-2-RU2-report.md



### arr-rp



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge`(311/346개 해시 일치), `arr-ru`(307/348개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 23:24. Stop 00:24 (cap 60 minutes). Items A (vacated prefix places) and B (non-JSON leaf through a verb).”

payment-2-RP-report.md



### arr-merge2



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-rp`(339/347개 해시 일치), `arr-ru`(310/348개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-ru2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge2`(346/349개 해시 일치), `arr-rp`(338/349개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

단위 보고서의 작업 근거를 보존했습니다. 이 사본의 별도 실행 수치는 확인이 필요합니다.

payment-2-RU2-report.md



### arr-p1a



배열 프레임과 내부 방문을 계수해 선택 뒤 작업량 경계를 점검했습니다.

이전 사본 가운데 `arr-merge2`(320/364개 해시 일치), `arr-ru2`(319/366개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

단위 보고서의 작업 근거를 보존했습니다. 이 사본의 별도 실행 수치는 확인이 필요합니다.

payment-2-P1a-report.md



### arr-g0



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge2`(347/347개 해시 일치), `arr-ru2`(346/349개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-merge3



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-p1a`(363/366개 해시 일치), `arr-ru2`(322/366개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-d3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge3`(366/366개 해시 일치), `arr-p1a`(363/366개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-xe



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-d3`(358/366개 해시 일치), `arr-merge3`(358/366개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Form.resetOptions: yes, cause B (read plus run). Its 3 failing cases are the replacement cases; resetRootLoad.ts:87 mounts a fresh root with the reset's option.”

payment-2-XE-report.md



### arr-xu



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-d3`(361/374개 해시 일치), `arr-merge3`(361/374개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 00:49. Stop 01:59 (cap 70 minutes). Ended 01:08. Copy: step-engine/arr-xu (cp -RP of arr-merge3, 86 text files repointed); scratch: arr-xu/scratchXU. "Run" = produced by a run; "read" = code read only.”

payment-2-XU-report.md payment-2-XU2-report.md payment-2-XU3-report.md



### arr-xp



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-d3`(340/370개 해시 일치), `arr-merge3`(340/370개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “caseContext.mts (run): visible after setContext(new URLSearchParams('mode=advanced')): new before false / after true; base true. contextContent.round-three 6 of 6 (run).”

payment-2-XP-report.md



### arr-merge4



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-xu`(364/372개 해시 일치), `arr-xe`(360/373개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-merge5



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-xp`(355/378개 해시 일치), `arr-merge4`(343/375개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-xu2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge4`(369/372개 해시 일치), `arr-xu`(362/373개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Copy: step-engine/arr-xu2, a cp -RP of arr-merge4, with 84 text files repointed outside node_modules, out* and record. Scratch: arr-xu2/scratchXU2. "Run" means a run produced it; "read" means I only read code.”

payment-2-XU2-report.md



### arr-xp2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge5`(357/379개 해시 일치), `arr-xp`(337/382개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 01:38. Stop 02:30 (cap 03:43). Copy step-engine/arr-xp2 (cp -RP of arr-merge5; 84 text files repointed, list in .xp2-repointed.txt). Scratch arr-xp2/scratchXP2. "run" = produced by a run; "read" = code read only.”

payment-2-XP2-report.md



### arr-merge6



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-xp2`(375/378개 해시 일치), `arr-merge5`(355/380개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-q5



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge4`(365/375개 해시 일치), `arr-xu2`(363/376개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “runa.sh seeds 1 to 8: 0 disagreements, keyOrderOnly 0, unrouted 0 (50 s). runarr.sh seeds 1 to 8: 0 disagreements (66 s).”

payment-2-Q5-report.md



### arr-xe2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(374/378개 해시 일치), `arr-xp2`(371/378개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “tsc both tsconfig files 0 errors. Both frame tests pass (1 of 1 each). runa 1-8: 0 disagreements. runarr 1-8: 0 disagreements. runarrtests new: 80 of 97 (cause 2 and cause 1).”

payment-2-XE2-report.md



### arr-xu3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(374/378개 해시 일치), `arr-xp2`(371/378개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 02:49. Stop 02:58 (cap 03:19). Copy step-engine/arr-xu3 (cp -RP of arr-merge6; 84 text files repointed outside node_modules, out, out-fill, record). Scratch arr-xu3/scratchXU3. "run" = produced by a run; "read" = code read only.”

payment-2-XU3-report.md



### arr-q2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(372/391개 해시 일치), `arr-xp2`(369/391개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Not run: the coordinator's full boundary set (tier2 final2, finalc, finalc2, c3).”

payment-2-Q2-report.md



### arr-q3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(373/394개 해시 일치), `arr-xp2`(370/394개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Functions (branches before -> after, read from measure.txt of q-m6 and q-q3, run). Phases go one directory below, named after the function:”

payment-2-Q3-report.md



### arr-q4



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(354/380개 해시 일치), `arr-xp2`(351/380개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “eslint sites, typed at the declaration (run: 0 in every file I changed):”

payment-2-Q4-report.md



### arr-q1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(374/387개 해시 일치), `arr-xp2`(371/387개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “File renamed too. The doc comment now states that every non-position-* refusal is classified as loop. Its only caller is compileFormInput.ts; grep finds no other reader in settle, harness, core-m1/p5 or contract-c1 (run).”

payment-2-Q1-report.md



### arr-xp3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge6`(377/378개 해시 일치), `arr-xp2`(374/378개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “caseFirstEngine.mts (run): a first write {} by engine.rootRef gives settled {"x":"control","o":{"y":2}} with arrivals [[],["x"],["o"],["o","y"]], the same as by {segments: []}; before the change it gave refused.”

payment-2-XP3-report.md



### arr-merge7



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-q4`(354/422개 해시 일치), `arr-q3`(349/422개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-r5



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(414/420개 해시 일치), `arr-q4`(350/423개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Not run: the coordinator's full boundary set (tier2), the reference interpreter on item b, tsc with the coordinator's acceptedKinds.ts change in place, and a run of a schema whose controls are a non-plain object.”

payment-2-R5-report.md



### arr-xe3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(414/419개 해시 일치), `arr-r5`(409/420개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Grep of settle/, harness/, core-m1/ for heldMount, holdMount, joinHeldMount (run): hits only in settle/entries (readEngineBinding.ts, runEngineOperation.ts, types/engineBinding.ts, joinHeldMount.ts). No reader outside them.”

payment-2-XE3-report.md



### arr-r1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(414/419개 해시 일치), `arr-xe3`(409/419개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

단위 보고서의 작업 근거를 보존했습니다. 이 사본의 별도 실행 수치는 확인이 필요합니다.

payment-2-R1-report.md



### arr-r2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(402/423개 해시 일치), `arr-r1`(397/423개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Not checked: finalc, finalc2, final2, whole suites, and the new check against the code before the repair (the scratch run before the repair shows the difference).”

payment-2-R2-report.md



### arr-r4



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(378/420개 해시 일치), `arr-r1`(373/420개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Brief check: the brief gives the unit cap (60 min), not minutes per item; I took the cap as the budget (read). A8 left to the entries unit as instructed.”

payment-2-R4-report.md



### arr-r3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge7`(414/421개 해시 일치), `arr-r1`(409/421개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Q4-2, a merge drops keys supplied as undefined: no difference. caseMergeUndefined.mts gives the same values and events on both arms for 4 patches. Nothing changed.”

payment-2-R3-report.md



### arr-merge8



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-r4`(375/426개 해시 일치), `arr-r2`(354/427개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-r7



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge8`(417/423개 해시 일치), `arr-r4`(373/426개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “runa 1-8: every line disagreements=0. runarr 1-8: disagreements=0 and core=7 product=0 on all 8.”

payment-2-R7-report.md



### arr-h1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge8`(423/423개 해시 일치), `arr-r7`(417/423개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Not run: the five boundary scripts, tsc, the frame tests, runa/runarr, runarrtests and quality.sh. No file under the source or the harness changed, so their results are the base's (out/m8-walls.txt, out/q-m8/). Quality before = after (read, no change).”

payment-2-H1-report.md



### arr-xe4



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-h1`(421/423개 해시 일치), `arr-merge8`(421/423개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “caseResetManual.mts (R3's case; run): all four rows now equal the product. Row 3 (form on, resetSubtree(DisableAutomaticWrites)) gives {} on both arms. In R3's output the new path gave {"box":{"a":"d"}}.”

payment-2-XE4-report.md



### arr-r6



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-h1`(369/431개 해시 일치), `arr-merge8`(369/431개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Readers hold no cast, typeof or "malformed" branch. Grep over the 60 changed or added files: grep -nE "\bas [A-Za-z(\[{]|typeof " gives 3 matches, all prose in types/form.ts doc comments ("as written", "as touched", "as they were"); 0 in code (run).”

payment-2-R6-report.md



### arr-xc1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge8`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 04:11, stop 04:19 (date). Copy: step-engine/arr-xc1 (ownCopy: pass, run). Base m8-walls.txt: end, no DIFFERS (read).”

payment-2-XC1-report.md



### arr-merge9



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-r6`(421/430개 해시 일치), `arr-r7`(366/431개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-merge10



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-merge9`(419/430개 해시 일치), `arr-r6`(413/430개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-r8



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge9`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Brief conflict: builder-rules.md forbids rund.sh and time measurement, but the brief requires them. I followed the brief through scratchR8/rundAt.sh, which is rund.sh with the root and output folder as arguments, so the base's run wrote nothing into the base.”

payment-2-R8-report.md



### arr-c1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge9`입니다.

단위 보고서의 작업 근거를 보존했습니다. 이 사본의 별도 실행 수치는 확인이 필요합니다.

payment-2-C1-report.md



### arr-h2



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge10`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 05:04, stop 05:18. Copy step-engine/arr-h2 (from arr-merge10; m10-walls.txt has end, no DIFFERS; ownCopy pass, run).”

payment-2-H2-report.md



### arr-r9



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge10`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “start 05:06, stop 05:21, follow-up 05:21-05:24 (date '+%H:%M'). Copy arr-r9 from arr-merge10 (record m10-walls.txt: end, no DIFFERS), ownCopy: pass. Nothing in the brief asks to weaken a check; none was weakened.”

payment-2-R9-report.md



### arr-merge11



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-c1`(410/436개 해시 일치), `arr-r9`(395/436개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-r10



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge11`(435/437개 해시 일치), `arr-c1`(410/437개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-xe5



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge11`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 05:48, stop 05:58 (cap 70). Copy: step-engine/arr-xe5 (from arr-merge11; m11-walls.txt has end, no DIFFERS; ownCopy pass, run). The brief gives one item with no per-item minutes; I took the 70-minute cap as that item's time.”

payment-2-XE5-report.md



### arr-h3



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge11`(436/436개 해시 일치), `arr-xe5`(434/436개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Start 05:51, stop 05:59. Copy step-engine/arr-h3 from arr-merge11 (m11-walls.txt has end, no DIFFERS; ownCopy pass, run).”

payment-2-H3-report.md



### arr-merge12



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-xe5`(433/437개 해시 일치), `arr-r10`(433/437개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-t1



트윈 레코드의 게시를 계수하고 보관값 복사 비용을 찾았습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge12`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “retireItem, freeRetired, admission/asides assign no published and grow no column: twin untouched there (see F2). OCCURRENCE_COLUMNS gains 'twin'; occurrenceTable.test.ts 2/2 pass (run).”

payment-2-T1-report.md



### arr-b1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge12`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “[run] 시작: 09:14 KST — date '+%H:%M'.”

B1-report.md



### arr-merge13



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-t1`(439/440개 해시 일치), `arr-b1`(426/440개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### gates-def



첫 조건 장면, 독립 기대값과 분류를 정리했습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-t2



트윈과 배열 게시 비용을 구간별로 재고 일반 호출 기준을 다시 맞췄습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge13`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “m13-walls.txt의 end와 DIFFERS 부재를 확인했습니다(read). ownCopy.sh는 arr-t2에서 통과했습니다(run).”

T2-report.md



### arr-merge14



배열의 채택 단위를 통합한 중간 사본입니다. 보고서와 판정표에서 통합 범위와 관측을 확인합니다.

이전 사본 가운데 `arr-t2`(442/443개 해시 일치), `arr-merge13`(431/443개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-x1



배열의 계약, 판정 또는 비용을 분리한 작업입니다. 채택 범위는 단위 보고서와 이후 병합 기록을 따릅니다.

이전 사본 가운데 `arr-merge14`(441/443개 해시 일치), `arr-t2`(440/443개 해시 일치)가 유사합니다. 부모 관계는 확인이 필요합니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### arr-t3



키 쓰기, 트윈 복사와 게시 비용을 나눠 측정하고 배열 도입 이후 남은 비용을 속도 단계로 넘겼습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge14`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “1차 시작·종료 (run) 10:39–11:03”

T3-report.md



### arr-merge15



배열 작업을 통합했습니다. 고정 차등 5건과 배열 테스트 파일 97/97이 통과했습니다. 거리와 미분류 실패는 0이었고, 배열 이전보다 1.10을 넘은 시간 셀은 18개 중 15개였습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge14 + arr-t3`입니다.

직접 연결할 단위 보고서를 확인하지 못했습니다.



### gates-def-2



장면 판정 정의를 확장하고 과거 장면을 재생할 비교 입력을 기록했습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Started 2026-12-12 12:54:26 KST; final run verified at 13:04:48 KST (10 min 22 s by local date). Work and evidence are in gates-def-2.”

AMEND-report.md



### gates-def-3



조건 장면의 분류와 참조 대조를 보완했습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “2026-12-12 KST. 추가 지시를 읽은 시각은 14:10:36, 검증 종료는 14:14:48입니다. 전체 2,521개 장면·8,655개 관측점의 실행 실패는 0개입니다. D는 정의, R은 참조 구현, P는 제품입니다.”

AMEND-report.md



### gates-g0



배열 최종본에 조건 판정 도구를 붙였습니다. 런타임은 배열 완료본과 같으며 첫 조건 절반의 기준으로 사용했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `arr-merge15`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) 원본 SHA-1 30개를 judge/SOURCES.txt에 기록해 대조했습니다. 계측을 추가한 run.mts를 제외한 판정기 파일 29개는 원본과 바이트가 같습니다.”

G0-report.md



### gates-u1



조건의 입력, 선택과 관측을 계약에 넣고 전반부 변경이 배열 관측을 바꾸지 않는지 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-g0`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) settle/propagation/assets/ARRAYS.md와 settle/propagation/DETAIL.md:5의 Requirements 첫 문단은 보관본과 바이트 단위로 일치합니다.”

U1-report.md



### gates-cut



조건 전반부를 끝까지 실행할 수 있는 단위로 나눠 판정 기준과 설치 순서를 정했습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Paths below are relative to gates-u1; engine file basenames refer to settle/. “Run” means executed against this copy. “Read” identifies a source finding. PASS numbers below are prospective requirements.”

REPORT.md



### gates-u2



조건 입력을 판정하기 위한 장면과 바인딩 범위를 보완했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-u1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run: 생성기 시드 1–16과 judge가 실제로 가져오는 장면 전체에서 조건 위치 6,213개를 비교했습니다. 검증기 기반 조건 84개, 같은 값의 판정 602회, 분기 표식 180개와 그룹 36개에서 차이 0건입니다.”

U2-report.md



### gates-b1



첫 조건 클래스를 연결했습니다. 8장면과 42관측 지점에서 차이가 없었고 오라클 154/154를 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-u1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “TRANSITION 1/2 — P/utils/install/installValue.ts:86 distinguishes an omitted key and a named clear. P/operation/utils/inputs/merge.ts:64 compares hidden merges to held portions. P/utils/presence/relive.ts:31 admits through the settled gate.”

B1-report.md



### gates-f0



조건 앞부분의 작은 진입 조합을 독립 사본에서 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-u1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run** [u1 refusal table] reproduces 3,406 tests with any refusal and 1,486 with a non-gate refusal. It records 4,368 with none.”

F0-report.md



### gates-b2



배열의 진입·이탈 및 위치가 관련된 조건 클래스를 추가했습니다. 부재와 명시적 지움을 구분하는 경계를 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “rungate.sh routes and counts matched B1. Seeds 4, 6 and 8 served with 0 disagreements. Seeds 1, 2, 3, 5 and 7 kept contract:gate.”

B2-report.md



### gates-i1



조건 작업과 병행해 고정 주입을 계약에 추가했습니다. 읽기와 호출 결과를 정착 작업의 경계 안에서 적용했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “F0 injection seeds 1–8 used core (new contract path). All 2,400 operations ran with 0 comparisons differing. The context probe checked callback isolation, guarded reentry, first-invalid reporting and protected loads.”

I1-report.md



### gates-b3



조건 선택을 데이터 변경과 같은 작업에서 계산했습니다. 새 선택과 보관 사실이 만나는 경계를 구분했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b2`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “The coordinator approved changing only harness/gateAssertions.mts:83. B1 used one refusal name for gated forms outside its seven scenes. G7 of gates-rule-v12.md gives a read along the positions of a gated array its own name.”

B3-report.md



### gates-b4



선택 후 표시되는 구조와 조건 결과를 게시했습니다. 드러난 기본값과 순서 결함은 후속 수리에 넘겼습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b3`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “U2 교체 직후 B3의 장면 JSON과 로그가 바이트 단위로 일치했습니다. 두 tsconfig, 프레임 2개, 일반·배열 시드와 품질이 통과했습니다. 추가 원시 기준 반복은 성공 27건에서 종료했고 최종 실행에서 전 범위를 확인했습니다.”

B4-report.md



### gates-r1



조건 없는 재귀 참조의 수요와 깊이를 확인했습니다. 43장면 중 25개, 210연산 중 130개가 계약 경로에서 실행됐고 차이는 0이었습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-i1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “5. **read** MODEL 84, 95–98. The existing journal selects a checkpoint and the engine tracks lifetimes. Use those paths for recursive bindings, readings and reports.”

R1-report.md



### gates-br



B3에서 드러난 resolver, 원본 배열과 동결 관련 증언을 수리했습니다. 후보 29건 중 20건을 통과시키고 남은 원인을 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b3`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “1. **등록 이탈 리졸버.** (read) I/state/runEngineOperation.ts:25에서 등록을 빈 목록으로 넘겨 MODEL 356의 커밋 처리에서 호출할 리졸버가 없었습니다. (run) 4, 16, 79, 80, 82, 94, 95, 96 통과. 등록 전달을 비우면 호출 순서와 보존값 검사가 실패했습니다.”

BR-report.md



### gates-b5



조건 이탈 시 게시와 보관을 같은 경계에서 반영했습니다. 일부 생성 시드의 미지원 경로를 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b4`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “rungates.sh b5와 경계 5 통과. 계약 경로 2,110장면·7,392엔드포인트 중 차이 0건, 참조/오라클 차이 0건, 오라클 154/154. 경로 누락·잘못된 거부 0건입니다.”

B5-report.md



### gates-i1b



I1의 주입 오류와 리셋 원본 보호 결함을 수리했습니다. 일곱 증언 파일에서 77/77을 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-r1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “2. **read** settle/publish/utils/outcome/utils/publishOutcomeReports.ts:34에서 공통 대상과 스키마 주소를 가진 서로 다른 발화의 진단이 기본 중복 제거 키를 공유했습니다(MODEL 268, 432). **run** 증인 4·5 통과, 배열 통합 파일 4/4 통과를 확인했습니다. 발화별 보고 순번을 제거하니 두 증인이 다시 실패했고 원복했습니다.”

I1B-report.md



### gates-i2



고정 주입의 추가 형태를 확인했습니다. 기존 주입 41장면, 새 조건 없는 10장면 및 합집합 288장면을 대조했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-i1b`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “I1의 거부에서 추가한 선언 | 판정 또는 바인딩 | 차이 0인 공개 참조 장면”

I2-report.md



### gates-bj



B5와 BR을 합쳤습니다. 겹친 13파일을 조정했고 2,110장면과 7,392관측 지점에서 차이 0을 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b5 + gates-br`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) rungates.sh bj와 경계 5 통과. 계약 2,110장면·7,392엔드포인트 차이 0, 오라클 154/154, 경로 누락·오거절 0/0. 제품 경로는 contract:options.terminal 400 및 contract:controls.injectTo 11.”

BJ-report.md



### gates-b6



컨텍스트를 읽는 조건을 지원했습니다. 이미 지원한 관측을 고정하고 조건 시드에서 차이 0을 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-bj`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) 기존 경로 읽기에 직접 정적 컨텍스트 멤버 체인과 선택적 접근, 문자열·숫자·키워드 키를 추가했습니다. 함수 호출, 변수·다른 경로·계산식으로 만든 키, 대입과 증감을 거절합니다. gateContextProof.mts의 허용 5건과 거절 10건이 통과했습니다.”

B6-report.md



### gates-br2



배열 교체로 생긴 항목도 기존 항목과 같은 적격 조건을 따르게 했습니다. 장면 7개와 관측 지점 34개를 추가했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-b6`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) S1 수정 전 5개에서 불일치를 재현했고, 수정 후 계약 경로 7개 전부 일치했습니다. 탐침의 고정 라우터 주소만 메모리에서 BR2로 바꾼 실행도 동일했습니다. S2 허용 7개와 S3 8쌍의 값, 비활성 목록 및 순서, 전달이 기준과 같았습니다. S3 커밋 추적과 기준의 파생 생존 이벤트 순서 차이 5건도 재현했습니다.”

BR2-report.md



### gates-br3



선택과 조건의 동시 변경을 수리했습니다. 장면 6개와 관측 지점 32개를 추가했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br2`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “(run) 루트 discriminator와 if 각각에 병합 키 순서 두 가지 및 닫은 뒤 선택을 변경하는 두 연산 대조군을 추가했습니다. 새 6장면·32엔드포인트 전부 참조와 일치합니다. 기존 장면 및 오라클은 그대로 대조했습니다.”

BR3-report.md



### gates-ml



조건과 주입·재귀 작업을 합쳤습니다. 48개 겹친 파일을 검토했고 2,123장면과 7,458관측 지점에서 차이 0을 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br3 + gates-i2`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “증인 파일 | 테스트 | I1b에서 통과한 경로 | ML 및 BR3에서 일치한 메시지”

ML-report.md



### gates-br4



선택 경로 결함 28건을 일곱 원인으로 나누어 수리했습니다. 기본값, 원본, 위치 읽기, 충돌과 미스핏을 고정했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-ml`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run** 기존 시험 파일 16개를 whole 설정과 --testTimeout=120000으로 파일별 실행했습니다. 증인 28개가 모두 계약 경로를 탔고 27개가 통과했습니다. [증인별 결과와 경로]”

BR4-report.md



### gates-br5



합친 경로의 남은 회귀를 수리해 값과 경계 판정의 기원을 다시 맞췄습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br4`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “read/run** MODEL 345의 체크포인트에서 사라진 출현은 원본 부재를 반환합니다. readOriginal.ts:17에서 모든 호출에 적용합니다. referencePropertyDemand.mts는 깊이 3과 12에서 각각 4연산 차이 0입니다. [깊이 비교]”

BR5-report.md



### gates-br6



조건 및 배열 원본 증언을 수리했습니다. 계약 경로 2,130장면과 7,478관측 지점에서 차이 0을 확인했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br5`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run** 상시 | 37/37 통과, 실패 0. JC1의 '3' 단언은 BR5와 일치했습니다. [로그]”

BR6-report.md



### gates-sp1



동적 레코드 형태와 빈 보고서 할당을 줄였습니다. 상시 검사 39/39를 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br6`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “read/run** 다른 레코드의 펼침·후속 대입도 조사했습니다. Graph의 전체 필드 명시는 셀별 효과가 일관되지 않아 원형을 유지했습니다. 임의 입력 키 사본과 실제 재배치·진단·주입에만 쓰는 레코드의 위치와 판단 근거를 기록했습니다. [파일·줄 근거]”

SP1-report.md



### gates-sp2



배열 너비에 따라 늘어나는 불필요한 방문을 줄이면서 선언 키 순서와 관측을 유지했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp1`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “read/run** SP1에서 G0보다 폭에 따른 호출 증가가 컸던 35개 함수의 규칙, 회복 단계와 3폭 호출을 추적했습니다. [함수별 규칙·단계]”

SP2-report.md



### gates-rs



참조 옆의 단일값 설정이 대상의 같은 일반 설정보다 우선하도록 했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp2`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 03:45 / 종료 04:41. 계약 확장은 ContributionInput.referencePriority 하나이며 판독은 orderContributionSettings 한 곳입니다. 계약 프레임 검사 2/2 통과했습니다 [run].”

RS-report.md



### gates-sp3



게시와 원본 관측을 유지하며 조건 이후 늘어난 호출과 방문을 줄였습니다. 2,141장면과 7,489관측 지점을 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-rs`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “[run] 퇴역 명령어 비율입니다. 열 순서는 객체 쓰기 64/256/1,024, 커밋 64, 컨텍스트 변경 64, 리프 쓰기 256, 기본값 로드 256입니다.”

SP3-report.md



### gates-def-4



판정 정의에 35장면을 추가해 2,207개에서 2,242개로 늘렸습니다. 기존 증언 32개는 그대로였습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “Scenes: 2207 -> 2242; 35 added; witnesses 32 -> 32.”

ARCH1-report.md CHANGES.md



### gates-br7



끝난 배열 슬롯의 로드 원본을 새 슬롯에 잇던 판정을 바로잡았습니다. 시드 23의 연산 184를 축소했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp3`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run** 최소 형태는 open:boolean과 rows:number[](active /open === true)입니다. load({open:true,rows:[1]}) → merge({open:false,rows:[]}) → merge({open:true,rows:[2]}) → reset('/rows/0'). 닫기나 길이 축소를 각각 빼면 두 경로의 결과가 일치합니다. [축소 관측]”

BR7-report.md



### arr-events



연구 또는 판정 자료를 담았습니다. 런타임 사본의 부모로 세지 않습니다.

부모 사본을 확정할 자료를 확인하지 못했습니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “All five reduced differences also reproduce on gates-g0 and arr-merge, the earliest arr-* copy with runarr.sh by file birth time. Thus they were present by that copy; no claim is made about an earlier engine or an exact introduction.”

REPORT.md



### gates-br8



이동한 잘못된 배열 항목의 미스핏을 참조와 대조했습니다. 시드 27, 91, 94의 세 차이를 분류했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br7`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 08:34 · 종료 09:14 · 계약 추가 participants[].kind?: string · 계약 프레임 2/2 통과 [run]”

BR8-report.md



### gates-br9



예산 오류의 체크포인트와 구 경로 관측을 바로잡았습니다. 계약 경로는 2,146장면과 7,512관측 지점에서 차이가 없었습니다. 이 사본이 SP4 이후 명령어 기준입니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br8`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “run** 개별 명령 24개에서 고정 행 25/25가 바이트 단위로 일치했습니다. 순환 17행(고유 시드 호출 12개), 주입 4행, 결함 1행, 두 프로브 3행입니다. gated=3 seed=2는 {"root":1,"node":9}를 그대로 보고합니다. [경계]”

BR9-report.md



### gates-sp4



명령어를 별도 프로세스에서 측정하고 레코드의 키 복사와 해석 비용을 줄였습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-br9`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 11:40 [run] · 최초 중단 12:02 [run] · 재개 12:25 [run] · 종료 13:03 [run]”

SP4-report.md



### gates-sp5



SP4에서 갈라져 일반 로드 호출을 줄이는 실험을 했습니다. 전반부에는 합치지 않았고 남은 검사는 05 속도 단계로 넘겼습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp4`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 13:04 · 종료 지시 13:32 [run]”

SP5-report.md



### gates-sp4r



SP4 회귀를 수리하고 시드 1–96 전수를 실행했습니다. 이후 자식 조회 수리는 이 사본에 포함되지 않습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp4`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 13:21 · 종료 13:44 [run]”

SP4R-report.md



### gates-sp4s



게시된 조회 객체의 제자리 수정을 없앴습니다. 상시 46/46, 고정 차등 5/5, 계약 경로 2,146장면과 7,512관측 지점에서 차이 0을 기록했습니다.

기록에서 확인되는 부모 또는 합류 사본은 `gates-sp4r`입니다.

보고서에는 다음과 같이 검사 수치가 기록되어 있습니다. “시작 14:31 · 종료 14:56 [run]”

SP4S-report.md



## 후속 단계와 판단 기록



브랜치 적용 단계에서는 제품 경로를 새 엔진 하나로 바꾸고 미지원 폼을 이름이 있는 오류로 거부합니다. 독립 참조와 고정 판정 입력을 유지하며, 조건 후반부와 결합 기능을 담당 단계에서 처리합니다.



인계 · [결정 원본](../archive/task/decisions.md) · 나중에 추가한 결정 · [문서 출처](DOCUMENT-SOURCES.tsv) · [실행 자료 보존 판정](REMOVABLE.md)

