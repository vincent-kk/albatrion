import Wave.StepWave.Form.Structure.Graph

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree

-- A field identifier is already typed. A decoded absolute path carries
-- the declaration graph selected for this wave, including declarations
-- below absent values. Only its edges are used; never expand on a proposal.
inductive Destination (N D : Type) where
  | field (key : String)
  | path (frozen : Schema N D) (names : List String)

namespace Route

variable {N D : Type} (g : Schema N D) (allows : D → Value.Kind → Bool)

def spelling : Step → String
  | .key k => k
  | .index i => toString i

-- An absent container follows the object-first rule. A numeric object
-- name keeps its spelling. An array accepts only canonical natural indices.
def coordinate (ds : List D) (v : Raw N) (name : String) : Option Step :=
  let object := ds.all fun d => allows d .object
  let array := ds.all fun d => allows d .array
  if array && (!object || v.map Value.kind == some .array) then
    let i := name.toList.foldl (fun n c => n * 10 + (c.toNat - '0'.toNat)) 0
    if toString i = name then some (.index i) else none
  else if object then some (.key name)
  else none

def bindPath (ds : List D) (v : Raw N) : List String → Option Addr
  | [] => if ds.isEmpty then none else some []
  | name :: rest => (coordinate allows ds v name).bind fun step =>
    (bindPath (g.targets ds step) (read? v [step]).join rest).map (step :: ·)

theorem selected (ds : List D) (v : Raw N) (name : String) (step : Step)
    (ok : coordinate allows ds v name = some step) : spelling step = name := by
  simp only [coordinate] at ok
  split at ok
  · split at ok
    · cases ok; assumption
    · contradiction
  · split at ok <;> cases ok
    rfl

theorem sound (ds : List D) (v : Raw N) (names : List String) (p : Addr)
    (ok : bindPath g allows ds v names = some p) :
    p.map spelling = names ∧ p.foldl g.targets ds ≠ [] := by
  induction names generalizing ds v p with
  | nil =>
    rw [bindPath] at ok
    split at ok
    · contradiction
    · cases ok
      rename_i empty
      exact ⟨rfl,by simpa using empty⟩
  | cons name ns ih =>
    simp only [bindPath,Option.bind_eq_some_iff,Option.map_eq_some_iff] at ok
    obtain ⟨t,ht,tail,htail,rfl⟩ := ok
    obtain ⟨hs,hd⟩ := ih _ _ _ htail
    simp only [List.map_cons,selected allows _ _ _ _ ht,hs,List.foldl_cons]
    exact ⟨trivial,hd⟩

#print axioms selected
#print axioms sound

end Route
end Wave.StepWave.Form
