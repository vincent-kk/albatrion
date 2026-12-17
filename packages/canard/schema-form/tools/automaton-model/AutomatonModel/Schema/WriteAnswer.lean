namespace AutomatonModel.Schema.WriteAnswer

structure Sample where
  x : Option Int := some 1
  y : Option Int := some 2
  ids : List (Nat × Int) := [(0, 1), (1, 2)]
  nextId : Nat := 2
  deriving DecidableEq

inductive Edit where
  | replaceBox | patchBox | wholeRows | push | pop | clear | insert | remove
  deriving DecidableEq

def edits : List Edit := [.replaceBox, .patchBox, .wholeRows, .push, .pop, .clear, .insert, .remove]

private def align (existing : List (Nat × Int)) (next : Nat) (values : List Int) :
    List (Nat × Int) × Nat :=
  match values with
  | [] => ([], next)
  | value :: rest =>
    match existing with
    | (id, _) :: tail =>
      let (items, endId) := align tail next rest
      ((id, value) :: items, endId)
    | [] =>
      let (items, endId) := align [] (next + 1) rest
      ((next, value) :: items, endId)

def reply (s : Sample) : Edit → Sample × Bool
  | .replaceBox => ({ s with x := some 3, y := none }, true)
  | .patchBox => ({ s with x := none }, true)
  | .wholeRows =>
    let (ids, nextId) := align s.ids s.nextId [2, 3]
    ({ s with ids, nextId }, true)
  | .push => ({ s with ids := s.ids ++ [(s.nextId, 4)], nextId := s.nextId + 1 }, true)
  | .pop => ({ s with ids := s.ids.dropLast }, true)
  | .clear => ({ s with ids := [] }, true)
  | .insert =>
    if s.ids.isEmpty then (s, false)
    else ({ s with ids := s.ids.take 1 ++ [(s.nextId, 5)] ++ s.ids.drop 1, nextId := s.nextId + 1 }, true)
  | .remove =>
    if s.ids.isEmpty then (s, false)
    else ({ s with ids := s.ids.drop 1 }, true)

end AutomatonModel.Schema.WriteAnswer
