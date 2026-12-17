import AutomatonModel.Engine.SolveRegisters

namespace AutomatonModel.Engine

def sweep (F : Form) (members : List Equation) : Nat → SolveFrame → Except FailureCause SolveFrame
  | 0, _ => .error (.sweepLimit (members.map Equation.key))
  | fuel + 1, frame => do
    let next ← members.foldlM (fun state eq => eq.propose F true state) frame
    let binds := fun (candidate : SolveFrame) =>
      let w := candidate.render
      (F.equations w.state w.overlay).map (·.key)
    if binds next != binds frame || (next.formulas == frame.formulas && next.gates == frame.gates) then return next
    else sweep F members fuel next

def solveComponent (F : Form) (equations : Array Equation) (deps : Array (List Nat))
    (frame : SolveFrame) (group : List Nat) : Except FailureCause SolveFrame :=
  let members := group.filterMap (equations[·]?)
  if cyclicGroup deps group then
    let gates := frame.gates.filter fun gate =>
      !members.any (fun e => e.key.rule.isNone && e.key.slot == gate.slot &&
        e.key.declaration == gate.declaration)
    let formulas := frame.formulas.filter fun r => !members.any (·.key == r.key)
    sweep F members (group.length * (F.limit + 1) + 2) { frame with gates, formulas }
  else members.foldlM (fun state eq => eq.propose F false state) frame

def FormulaRegister.stillBound (r : FormulaRegister) (w : Work) (places : List Place) : Bool :=
  let slot := (r.boundKey w places).slot
  places.any fun p => p.binding == { r.place.binding with slot } &&
    p.owners == r.place.owners && p.selected.contains r.key.declaration

/-- The provisional answer is current only for the tuple from which it was calculated. -/
def SolveFrame.planCurrent (F : Form) (frame : SolveFrame) (w : Work) (places : List Place) (e : Equation) : Bool :=
  (frame.formulas.filter (fun r => r.boundKey w places == e.key)).all fun r =>
    (e.attached places).any fun p => p.lineage == r.place.lineage &&
      match r.effect with
      | .answer q _ =>
        (q.val.seen == e.reads.map (w.read places p.slot)) && !frame.held.defaultWaiting F p places
      | .deferred =>
        frame.held.defaultWaiting F p places && (e.question frame.held w p (e.key.rule.getD 0) places).shouldAsk
      | .observe _ => true

def SolveFrame.equationReady (F : Form) (frame : SolveFrame) (w : Work)
    (places : List Place) (e : Equation) : Bool :=
  e.isCurrent F frame.held w places && frame.planCurrent F w places e

def SolveFrame.componentReady (F : Form) (frame : SolveFrame) (w : Work)
    (places : List Place) (equations : Array Equation) (deps : Array (List Nat))
    (group : List Nat) : Bool :=
  group.all (fun i => (equations[i]?).all (frame.equationReady F w places)) &&
    (!cyclicGroup deps group || (componentStamp frame.held w places equations deps group).reusable frame.stamps)

def SolveFrame.nextComponent (F : Form) (frame : SolveFrame) (w : Work)
    (places : List Place) (equations : Array Equation) (deps : Array (List Nat))
    (groups : List (List Nat)) : Option (List Nat) :=
  groups.find? (!frame.componentReady F w places equations deps ·)

def SolveFrame.recordComponent (F : Form) (frame : SolveFrame) (keys : List EquationKey) : SolveFrame :=
  let w := frame.render
  let equations := F.equations w.state w.overlay
  let deps := dependencyRows equations
  let group := (List.range equations.size).filter fun i => (equations[i]?).any fun eq => keys.contains eq.key
  let stamp := componentStamp frame.held w (w.project F) equations deps group
  { frame with stamps := stamp :: frame.stamps.filter (·.members != keys) }

/-- A component runs when its local observations or any incoming cyclic influence are stale. -/
def solveLayout (F : Form) : Nat → SolveFrame → Except FailureCause Work
  | 0, _ => .error .layoutLimit
  | fuel + 1, frame => do
    let w := frame.render
    if let some failure := w.closureFailure then throw failure.val
    let places := w.project F
    let equations := F.equations w.state w.overlay
    let deps := dependencyRows equations
    let order := components deps
    let stamps := componentStamps frame.held w places equations deps (order.getD [])
    let localReady := equations.all (frame.equationReady F w places)
    if localReady && stamps.all (·.reusable frame.stamps) then
      let attached := frame.formulas.filter (·.stillBound w places)
      if attached.length == frame.formulas.length then return w
      else solveLayout F fuel { frame with formulas := attached }
    else
    let active := { frame with stamps := frame.stamps.filter stamps.contains }
    let some groups := order | .error .dependencyOrder
    let some group := active.nextComponent F w places equations deps groups
      | .error .dependencyOrder
    let solved ← solveComponent F equations deps active group
    let keys := group.filterMap fun i => equations[i]?.map (·.key)
    let recorded := if cyclicGroup deps group then solved.recordComponent F keys else solved
    solveLayout F fuel recorded

def solveBudget (F : Form) (w : Work) : Nat :=
  let authored := F.declarations.foldl (fun count d => count + d.rules.length + 1) 0
  let occurrences := F.instanceBound w * authored
  (F.limit + 1) * (occurrences + 1) * (occurrences + 1)

/-- Reuse the equation solver with the closing hosts open and only their children
    writable. Their returned view supplies the payload and never becomes the operation state. -/
def closingSolve (F : Form) (w : Work) (hosts : List Place) : Except FailureCause Work :=
  let branch := { F with closingBranches := hosts.map Place.slot }
  solveLayout branch (solveBudget branch w) (SolveFrame.start branch w)

def SolveFrame.forOperation (F : Form) (w : Work) : SolveFrame :=
  { SolveFrame.start F w with solveBranches := closingSolve F }

def solve (F : Form) (w : Work) : Except FailureCause Work :=
  (solveLayout F (solveBudget F w) (SolveFrame.forOperation F w)).map
    (fun solved =>
      let places := solved.project F
      (solved.captureSolved places).inheritSolved places)

def Form.places (F : Form) (s : State) : Option (List Place) :=
  (solve F (s.startWork false)).toOption.map (fun w => w.project F)

end AutomatonModel.Engine
