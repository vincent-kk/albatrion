import AutomatonModel.Engine.Dependency
import AutomatonModel.Engine.Duties
import AutomatonModel.Engine.Commit
import AutomatonModel.Engine.Budget

namespace AutomatonModel.Engine
open Shape (Slot)

inductive Outcome where
  | finished | failed | refused
  deriving DecidableEq, Repr

structure Claimed where
  slot : Slot
  value : Reading
  cause : Nat
  wave : Nat
  deriving DecidableEq, Repr

/-- A write can replace an owning source or start an ancestor container. -/
def Claimed.touches (claim : Claimed) (slot : Slot) : Bool :=
  slot.isWithin claim.slot || claim.slot.isWithin slot

inductive WriteOwner where
  | input
  | formula (rule : RuleId)
  | default (rule : RuleId)
  | injection (rule : RuleId)
  deriving DecidableEq, Repr

def WriteOwner.respectsLoadProtection : WriteOwner → Bool
  | .formula _ | .default _ | .injection _ => true
  | .input => false

structure WriteNotice where
  slot : Slot
  content : Content
  owner : WriteOwner
  deriving DecidableEq, Repr

structure WriteAttempt where
  notice : WriteNotice
  /-- A rule can aim at a known lifetime. Input placement addresses a slot before selection. -/
  lineage : Option (List Lifetime) := none
  shown : Bool := false
  ignored : Bool := false

def WriteAttempt.forContent (places : List Place) (candidate target : Slot) (content : Content)
    (owner : WriteOwner) : WriteAttempt :=
  let known := (places.find? (·.slot == candidate)).map fun p =>
    { p.binding with slot := target } :: p.owners
  ⟨⟨target, content, owner⟩, known, known.isSome, false⟩

def WriteAttempt.forTarget (places : List Place) (candidate target : Slot) (value : Reading)
    (owner : WriteOwner) : WriteAttempt :=
  WriteAttempt.forContent places candidate target (.scalar value) owner

def WriteAttempt.holds (attempt : WriteAttempt) (p : Place) : Bool :=
  p.slot == attempt.notice.slot && attempt.lineage.all (· == p.lineage)

inductive FailureCause where
  | equationLimit (key : EquationKey)
  | sweepLimit (members : List EquationKey)
  | layoutLimit
  | settlementLimit
  | reactionLimit (violations : List BudgetViolation)
  | dependencyOrder
  | expressionThrew (key : EquationKey)
  | closingBranch (cause : FailureCause)
  deriving DecidableEq, Repr

/-- Only answers with a value or an explicit no-write decision can enter the working journal. -/
inductive RuleAnswer where
  | set (value : Reading)
  | keep
  deriving DecidableEq

def Answer.checked (key : EquationKey) : Answer → Except FailureCause RuleAnswer
  | .set value => .ok (.set value)
  | .keep => .ok .keep
  | .threw => .error (.expressionThrew key)

structure Result where
  state : State
  outcome : Outcome
  log : List Claimed := []
  asked : List RuleId := []
  formulaQuestions : List { q : FormulaQuestion // q.hasReason } := []
  dropped : List WriteNotice := []
  typeConflicts : List TypeConflict := []
  rejectedInput : Option Input := none
  refusal : Option Refusal := none
  removed : Reading := none
  failure : Option FailureCause := none
  deriving Repr

def Result.isFinished (r : Result) : Bool := r.outcome == .finished

/-- One trace preserves the order of all calls and the reason attached to each formula call. -/
inductive AskedRule where
  | formula (question : { q : FormulaQuestion // q.hasReason })
  | default (id : RuleId)
  | injection (id : RuleId)
  | departure (id : RuleId)

def AskedRule.id : AskedRule → RuleId
  | .formula q => q.val.id
  | .default id | .injection id | .departure id => id

def AskedRule.question : AskedRule → Option { q : FormulaQuestion // q.hasReason }
  | .formula q => some q
  | _ => none

structure SolvedView where
  state : State
  overlay : SourceOverlay := {}

structure Work where
  state : State
  /-- Departure expressions read the preceding committed solution. -/
  entry : State
  /-- A load starts a new history, even for the places it leaves hidden. -/
  baseline : State
  overlay : SourceOverlay := {}
  previousSolve : Option SolvedView := none
  budget : Budget := {}
  caused : Ancestry := []
  writes : List WriteAttempt := []
  wholeWrites : List Slot := []
  pauseCells : List (Slot × Option Cell) := []
  pauseFormulas : List Memo := []
  pauseReactions : List Memo := []
  pauseObserved : List RuleId := []
  scopedMemos : List Memo := []
  scopedReactions : List Memo := []
  isLoad : Bool
  initialScope : Option Slot := none
  automatic : Bool := true
  openingSeeds : List Slot := []
  closureFailure : Option { cause : FailureCause // ∀ reports, cause ≠ .reactionLimit reports } := none
  wave : Nat := 1
  omitted : List Slot := []
  freshDefault : Option Slot := none
  triedDefaults : List RuleId := []
  deferred : List RuleId := []
  defaulted : List (Slot × Pattern × Kind) := []
  departed : List Slot := []
  log : List Claimed := []
  evaluations : List AskedRule := []

def State.startWork (placed : State) (isLoad : Bool) (omitted : List Slot := [])
    (entry : State := placed) : Work :=
  let baseline := if isLoad then placed else entry
  { state := placed, entry, baseline, isLoad, omitted
    pauseFormulas := baseline.memos, pauseReactions := baseline.reactions }

/-- A tuple can change the declaration at an existing item number without replacing its source. -/
def Work.startedVisibleAt (w : Work) (slot : Slot) (owners : Option (List Lifetime)) : Bool :=
  (w.baseline.live.any (·.slot == slot)) &&
    owners.all (fun lineage => (w.baseline.replacementScope lineage).isEmpty)

def Work.startedVisible (w : Work) (p : Place) : Bool :=
  w.startedVisibleAt p.slot (some p.lineage)

def Work.captureInput (w : Work) : Work :=
  { w with pauseCells := w.baseline.live.map fun p =>
    (p.slot, (w.state.cell p.slot).map (adoptCell w.baseline.live p.slot)) }

/-- An existing or paused lifetime keeps its ancestry even across a different selected layout. -/
def Work.inheritSolved (w : Work) (places : List Place) : Work :=
  let pending := places.filter fun p => !w.state.wasThere p
  let budget := pending.foldl (fun ledger p =>
    if (ledger.lineage.lookup p.lineage).isSome then ledger else
      let scope := w.state.replacementScope p.lineage
      let inherited := (ledger.births.lookup (p.slot, scope)).getD ((ledger.atLineage p.owners).join w.caused)
      ledger.record p.lineage inherited) w.budget
  { w with budget }

/-- A source that survived into a solved layout is held even if it arrived during an earlier pause. -/
def Work.captureSolved (w : Work) (places : List Place) : Work :=
  let adopted := places.filter fun p => w.startedVisible p && w.log.any (·.touches p.slot)
  let cells := adopted.map fun p =>
    (p.slot, (w.state.selectedCell w.overlay p.slot p.lineage).map (adoptCell places p.slot))
  let noticed := w.writes.map fun attempt =>
    if adopted.any (fun p => attempt.holds p &&
      (w.state.selectedCell w.overlay p.slot p.lineage).any (·.content == attempt.notice.content)) then
      { attempt with shown := true }
    else attempt
  { w with pauseCells := cells ++ w.pauseCells, writes := noticed }

def Work.asked (w : Work) : List RuleId := w.evaluations.map AskedRule.id

def Work.formulaQuestions (w : Work) : List { q : FormulaQuestion // q.hasReason } :=
  w.evaluations.filterMap AskedRule.question

def Work.report (w : Work) (asked : AskedRule) : Work :=
  { w with evaluations := w.evaluations ++ [asked] }

def Memo.matches (m : Memo) (p : Place) (id : Nat × Nat) : Bool :=
  m.slot == p.slot && m.pattern == p.pattern && m.kind == p.kind && m.rule == id

def State.priorFormulaSubscription (s : State) (p : Place) (id : Nat × Nat) : Option Memo :=
  s.memos.find? (·.matches p id)

def Memo.forPlace (p : Place) (id : Nat × Nat) (seen : List Reading) : Memo :=
  ⟨p.slot, p.pattern, p.kind, id, seen⟩

def State.remember (s : State) (m : Memo) (single : Bool := false) : State :=
  { s with memos := m :: s.memos.filter fun old => !(old.slot == m.slot && (single || old.rule == m.rule)) }

def State.rememberGate (s : State) (m : GateMemo) : State :=
  { s with gates := m :: s.gates.filter fun old =>
    !(old.slot == m.slot && old.declaration == m.declaration) }

def State.lookupGate (s : State) (e : EquationKey) : Option GateMemo :=
  s.gates.find? fun g => g.slot == e.slot && g.declaration == e.declaration

def Work.rememberFormula (w : Work) (p : Place) (id : Nat × Nat) (seen : List Reading)
    (single : Bool := false) : Work :=
  let m := Memo.forPlace p id seen
  let working := if w.startedVisible p then
    { w with pauseFormulas := m :: w.pauseFormulas.filter fun old => !(old.slot == p.slot && (single || old.matches p id))
             pauseObserved := (p.slot, id) :: w.pauseObserved }
    else w
  if (w.state.replacementScope p.lineage).isEmpty then { working with state := w.state.remember m single }
  else { working with scopedMemos := m :: w.scopedMemos.filter fun old => !(old.slot == p.slot && (single || old.matches p id)) }

def Work.project (w : Work) (F : Form) : List Place := F.project w.state w.overlay

def Work.read (w : Work) (places : List Place) (slot : Slot) (ref : Ref) : Reading :=
  w.state.read places slot ref w.overlay

def Work.lineageFor (places : List Place) (slot : Slot) : List Lifetime :=
  places.foldl (fun owners p => if slot.isWithin p.slot then p.lineage else owners) []

def Work.source (w : Work) (places : List Place) (slot : Slot) : Option Cell :=
  w.state.selectedCell w.overlay slot (Work.lineageFor places slot)

def Work.isStartingAt (w : Work) (slot : Slot) : Bool :=
  w.isLoad || w.initialScope.any slot.isWithin ||
    (lineage slot).tail.any w.baseline.holdsTerminal

private def Work.noLaterArrayWrite (w : Work) (slot : Slot) (stamp : Nat × Nat) : Bool :=
  !w.log.any fun claim => claim.slot == slot &&
    (claim.cause > stamp.1 || (claim.cause == stamp.1 && claim.wave > stamp.2))

/-- Filling a declared prefix can extend the array without replacing its initial extent. -/
def Work.keepsInitial (w : Work) (slot : Slot) (original current : Option Cell) : Bool :=
  original == current || match original, current with
  | some ⟨.array initial, cause, wave, _⟩, some ⟨.array now, _, _, _⟩ =>
    initial.isPrefixOf now && w.noLaterArrayWrite slot (cause, wave)
  | _, _ => false

def Work.protects (w : Work) (places : List Place) (slot : Slot) : Bool :=
  let source := w.source places slot
  let fromLoad := (w.isLoad || w.initialScope.any slot.isWithin) &&
    w.baseline.seeds.contains slot && w.keepsInitial slot (w.baseline.cell slot) source
  let fromInsertion := w.initialScope.any slot.isWithin && w.overlay.supplied.contains slot &&
    source.any (fun cell => cell.cause == w.state.clock && cell.wave == 0)
  let fromOpening := w.openingSeeds.contains slot &&
    (w.pauseCells.lookup slot).any (fun old => w.keepsInitial slot old source)
  let fromDefault := source.any fun cell =>
    w.overlay.initialDefaults.contains (slot, cell.cause, cell.wave) ||
    match cell.content with
    | .array _ =>
      w.log.any fun claim =>
        claim.slot == slot && (claim.value.any fun value => match value with
          | .array _ => true
          | _ => false) &&
        w.overlay.initialDefaults.contains (slot, claim.cause, claim.wave) &&
        w.noLaterArrayWrite slot (claim.cause, claim.wave)
    | _ => false
  (fromLoad || fromInsertion || fromOpening || fromDefault) &&
    (places.find? (·.slot == slot)).any (fun p => w.state.acceptsSource p w.overlay)

/-- An initial branch can take default entries at its unfilled places. -/
def Work.defaultMayFill (w : Work) (p : Place) : Bool :=
  !w.state.acceptsSource p w.overlay ||
  (w.isStartingAt p.slot && w.protects [p] p.slot && !p.output.terminal &&
    (w.state.layout w.overlay p == .object || w.state.layout w.overlay p == .array))

/-- An accepted load null protects its container even from a write addressed to a child. -/
def Work.protectedNullOwner (w : Work) (places : List Place) (slot : Slot) : Bool :=
  (lineage slot).any fun parent => parent != slot && w.protects places parent &&
    (w.source places parent).any (·.content == .scalar (some .null))

/-- Stamps determine precedence, and equality uses the stored source rather than its conversion. -/
def Work.refusesScalar (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause : Nat) (respectsLoadProtection : Bool := true) : Bool :=
  w.protectedNullOwner places slot || (respectsLoadProtection && w.protects places slot) ||
    (w.source places slot).any (fun old => old.content == .scalar value || !(old.admits cause w.wave))

def Work.stageSource (w : Work) (scope : List Lifetime) (slot : Slot) (value : Content) (cause : Nat) :
    Work :=
  let old := w.overlay.sources.filter fun source => !(source.slot == slot && source.scope == scope)
  let source : ScopedSource := ⟨slot, scope, ⟨value, cause, w.wave, none⟩⟩
  { w with overlay := { w.overlay with sources := source :: old } }

def Work.ensureContainer (lineage : List Lifetime) (cause : Nat) (w : Work) (owner : Lifetime) : Work :=
  let ancestors := lineage.dropWhile (·.slot != owner.slot)
  let scope := w.state.replacementScope ancestors
  let source := (w.state.selectedCell w.overlay owner.slot ancestors).map Cell.content
  if scope.isEmpty then w else
  match owner.kind with
  | .object => if source == some .object then w else w.stageSource scope owner.slot .object cause
  | .array =>
    match source with
    | some (.array _) => w
    | _ => w.stageSource scope owner.slot (.array []) cause
  | _ => w

def Work.startContainers (w : Work) (lineage : List Lifetime) (cause : Nat) : Work :=
  lineage.reverse.foldl (Work.ensureContainer lineage cause) w

def Work.writeLineage (places : List Place) (slot : Slot) : List Lifetime :=
  match slot with
  | .vacant array _ => Work.lineageFor places array
  | _ => Work.lineageFor places slot

def Work.fillInScope (w : Work) (places : List Place) (slot : Slot) (cause : Nat) :
    Work × Slot :=
  match slot with
  | .vacant array index =>
    let owners := Work.lineageFor places array
    let members := w.state.selectedMembers w.overlay array owners
    match members[index]? with
    | some number => (w, .item array number)
    | none =>
      let added := List.range' w.state.nextItem (index + 1 - members.length)
      let next := w.state.nextItem + added.length
      let reserved := { w with state := {w.state with nextItem := next} }
      let grown := reserved.stageSource (w.state.replacementScope owners) array (.array (members ++ added)) cause
      (grown, .item array (next - 1))
  | _ => (w, slot)

/-- A write can fill a visible ancestor's extent as well as its direct target. -/
def Work.captureVisibleWrite (before after : Work) (places : List Place) (target : Slot) : Work :=
  let changed := places.filter fun p =>
    before.startedVisible p && target.isWithin p.slot &&
      before.state.selectedCell before.overlay p.slot p.lineage !=
        after.state.selectedCell after.overlay p.slot p.lineage
  let kept := changed.map fun p =>
    (p.slot, (after.state.selectedCell after.overlay p.slot p.lineage).map (adoptCell places p.slot))
  { after with pauseCells := kept ++ after.pauseCells }

/-- An effective scalar install closes any overwritten array extent in its own lifetime. -/
def Work.writeScalar (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause : Nat) (owner : WriteOwner := .input) : Work :=
  let working := { w with writes := w.writes ++ [WriteAttempt.forTarget places slot slot value owner] }
  if working.refusesScalar places slot value cause owner.respectsLoadProtection then working
  else
    let lineage := Work.writeLineage places slot
    let scope := w.state.replacementScope lineage
    if scope.isEmpty then
      match working.state.fill slot cause working.wave with
      | none => working
      | some (filled, target) =>
        let updated := filled.claim target (.scalar value) cause working.wave
        w.captureVisibleWrite { working with
          state := updated.endUnlisted
          writes := w.writes ++ [WriteAttempt.forTarget places slot target value owner]
          wholeWrites := target :: working.wholeWrites
          log := working.log ++ [Claimed.mk target value cause working.wave] } places target
    else
      let started := working.startContainers (lineage.filter (·.slot != slot)) cause
      let (filled, target) := started.fillInScope places slot cause
      let updated := filled.stageSource scope target (.scalar value) cause
      w.captureVisibleWrite { updated with
        writes := w.writes ++ [WriteAttempt.forTarget places slot target value owner]
        wholeWrites := target :: working.wholeWrites
        log := working.log ++ [Claimed.mk target value cause working.wave] } places target

end AutomatonModel.Engine
