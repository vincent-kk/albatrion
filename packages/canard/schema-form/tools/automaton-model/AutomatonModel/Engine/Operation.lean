import AutomatonModel.Engine.Commit
import AutomatonModel.Engine.Publication
import AutomatonModel.Engine.ReactionBudget

namespace AutomatonModel.Engine
open Shape (Slot)

/-- A departure can reject the operation. Its successful clear ends the lifetime. -/
def oneDeparture (current : Work) (member : AttachedRule) : Except FailureCause Work :=
  match member.rule.kind with
  | .clear => do
    let slot := member.place.slot
    let entry := current.entry
    let formula := member.rule.formula
    let reads := entry.read entry.live slot (.value 0 []) :: formula.reads.map (entry.read entry.live slot)
    let _ ← (formula.run reads).checked ⟨slot, member.id.1, some member.id.2⟩
    let working := current.report (.departure (slot, member.id))
    return { working with departed := slot :: working.departed }
  | _ => .ok current

/-- Only an endpoint departure can end a paused lifetime. -/
def applyDepartures (F : Form) (w : Work) (places : List Place) : Except FailureCause Work :=
  let current := { w with departed := [] }
  if w.isLoad || !w.automatic then .ok current else
  let vanished := w.baseline.live.filter fun p =>
    !places.any (·.slot == p.slot) && !current.ended places p.slot && w.state.hasMembership p.slot
  (F.attachedRules vanished).foldlM oneDeparture current

def applyInjection (F : Form) (places : List Place) (w : Work) (entry : ProposedWrite) : Work :=
  let written := w.writeAnswer places entry.slot entry.value w.state.clock (.injection entry.rule)
  w.inheritWrite written (written.project F) (w.budget.atLineage entry.lineage)

def applyInjections (F : Form) (places : List Place) (w : Work) (entries : List ProposedWrite) : Work :=
  entries.foldl (applyInjection F places) w

/-- Each iteration solves its sources before choosing a default or collecting a layer. -/
def settleWithin (F : Form) : Nat → Work → Except FailureCause Work
  | 0, _ => .error .settlementLimit
  | fuel + 1, w => do
    let solved ← solve F w
    let places := solved.project F
    let (tested, default) ← nextDefault F solved places
    let last := some (SolvedView.mk solved.state solved.overlay)
    match default with
    | some (candidate, value) =>
      let next ← offerDefault F tested places candidate value
      settleWithin F fuel { next with previousSolve := last }
    | none =>
      if !tested.deferred.isEmpty then
        settleWithin F fuel { tested with previousSolve := last, freshDefault := none }
      else
      let (fired, entries) ← collectLayer F places tested
      let applied := applyInjections F places fired entries
      if applied.log.length == fired.log.length then
        let endpoint ← applyDepartures F applied places
        return { endpoint with state := endpoint.publish places }
      else settleWithin F fuel { applied with
        wave := applied.wave + 1
        previousSolve := last
        freshDefault := none }

def settle (F : Form) (w : Work) : Except FailureCause Work :=
  settleWithin F (F.settlementBound w) w

def address (s : State) : Slot → String
  | .root => ""
  | .prop owner key => address s owner ++ "/" ++ key
  | .item array number => address s array ++ "/" ++ toString ((s.members array).idxOf number)
  | .vacant array index => address s array ++ "/" ++ toString index

def State.inputWork (s : State) (F : Form) (i : Input) : Work :=
  let direct := s.placeInput F i
  let input := s.preparePlacement F i direct
  let initial := direct.state.startWork i.isLoad direct.omitted (if i.isLoad then direct.state else s)
  let baseline := if i.startScope.isSome then direct.state else s
  let seeded := { initial with
      baseline
      pauseFormulas := baseline.memos
      pauseReactions := baseline.reactions }
  let w := seeded.captureInput
  { w with
    initialScope := i.startScope.orElse (fun _ => i.insertedScope s.nextItem)
    automatic := i.usesAutomatic (!F.disableAutomaticWrites)
    state := input.state
    openingSeeds := input.openingSeeds
    wholeWrites := input.wholeWrites
    pauseCells := w.pauseCells ++ input.openingSeeds.map (fun slot => (slot, input.state.cell slot))
    overlay := { supplied := (input.offered.filter (!input.skipped.contains ·.1)).map Prod.fst }
    writes := input.offered.map (fun e =>
      ⟨⟨e.1, e.2, .input⟩, none, w.baseline.live.any (·.slot == e.1), input.skipped.contains e.1⟩) }

/-- Placement and all automatic writes stay provisional until the calculation settles. -/
def step (F : Form) (s : State) (i : Input) : Result :=
  if s.refuses i then { state := s, outcome := .refused, rejectedInput := some i, refusal := s.refusal i } else
  match settle F (s.inputWork F i) with
  | .error cause =>
    { state := s, outcome := .failed, rejectedInput := some i, failure := some cause }
  | .ok result =>
    { state := result.state, outcome := .finished, log := result.log
      asked := result.asked, formulaQuestions := result.formulaQuestions
      dropped := result.droppedWrites result.state.live
      removed := i.poppedArray.bind fun array =>
        (s.members array).getLast?.bind fun id => s.publishedAt (.item array id)
      typeConflicts := result.state.live.filterMap fun p =>
        (F.facetedKinds p.slot p.pattern p.selected).bind (·.2.2) }

def play (F : Form) (inputs : List Input) (s : State := {}) : State :=
  inputs.foldl (fun s i => (step F s i).state) s

/-- Read the settled source using its selected places, with output array positions. -/
def show_ (F : Form) (s : State) : Option (List (String × Data)) :=
  some ((F.project s).filterMap fun p => (s.readPlace p).map (address s p.slot, ·))

end AutomatonModel.Engine
