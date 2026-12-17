namespace AutomatonModel.Schema.AnswerSheet

structure Facet where
  derives : Bool
  defaults : Bool
  gates : Bool

structure Scenario where
  base : Facet
  yes : Facet
  no : Facet

inductive Move where
  | choose (yes : Bool)
  | allow (allowed : Bool)
  | seed (value : Int)
  | write (value : Int)

structure Model where
  yes : Bool := false
  allowed : Bool := true
  seed : Int := 4
  visible : Bool := false
  appeared : Bool := false
  value : Option Int := none
  observed : Option (Nat × Int) := none

def Model.output (m : Model) : Bool × Option Int :=
  (m.visible, if m.visible then m.value else none)

/-- Independently compute the outcome for a two-branch scalar field. -/
def finish (authored : Scenario) (prior offered : Model) : Model :=
  let (rank, fragment) := if offered.yes then (2, authored.yes) else (3, authored.no)
  let plain := !authored.base.gates || offered.allowed
  let branch := !fragment.gates || offered.allowed
  let live := plain || branch
  if !live then { offered with visible := false, value := prior.value, observed := prior.observed }
  else
    let formula := if branch && fragment.derives then some rank
      else if plain && authored.base.derives then some 1 else none
    let initial := if branch && fragment.defaults then some (10 * Int.ofNat rank)
      else if plain && authored.base.defaults then some 10 else none
    let observed := formula.map (·, offered.seed)
    let fill := if !prior.appeared && offered.value.isNone then initial else none
    let reading := fill.or <| if observed != prior.observed || (!prior.appeared && offered.value.isNone) then
        (formula.map (fun n => Int.ofNat (n + 1) * offered.seed)).or offered.value
      else offered.value
    { offered with visible := true, appeared := true, value := reading, observed }

def initially (scenario : Scenario) (provided : Bool) : Model :=
  let offered : Model := { value := if provided then some 91 else none }
  let initial := finish scenario {} offered
  if provided && initial.visible then { initial with value := offered.value } else initial

def advance (scenario : Scenario) (before : Model) (move : Move) : Model :=
  let offered := match move with
    | .choose yes => { before with yes }
    | .allow allowed => { before with allowed }
    | .seed seed => { before with seed }
    | .write value => { before with value := some value }
  finish scenario before offered

def moves : List Move := [.choose true, .choose false, .allow false, .allow true, .seed 5, .write 99]

private def facets : List Facet :=
  [false, true].flatMap fun derives =>
    [false, true].flatMap fun defaults =>
      [false, true].map fun gates => ⟨derives, defaults, gates⟩

def scenarios : List Scenario :=
  facets.flatMap fun base => facets.flatMap fun yes => facets.map fun no => ⟨base, yes, no⟩

end AutomatonModel.Schema.AnswerSheet
