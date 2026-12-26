import Wave.StepWave.Form.Input.Calculation
import Wave.Schema.Lifecycle.Entry

namespace Wave.StepWave.Form.Origin
open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Activity.Extras.Nested (Names Data)

variable {N : Type}

-- The remaining shape of the OLD supply, never used as a proposed value.
-- A whole-object edit can continue nested objects, but no old array rows.
def overlap (old : Raw N) : Value N → Raw N
  | .object ⟨d,f⟩ => match old with
    | some (.object o) =>
      some (.object (Object.empty.overlay ⟨d,fun k h => overlap (o.read k) (f k h)⟩))
    | _ => none
  | _ => none

-- Follow existing positions only. Unlike a data write, a projection
-- cannot materialize a previously absent ancestor.
def follow (f : Raw N → Raw N) : Addr → Raw N → Raw N
  | [], v => f v
  | .key k :: q, some (.object o) =>
      some (.object (o.write k (follow f q (o.read k))))
  | .index i :: q, some (.array a) =>
      some (.array (if h : i < a.length then
        a.write ⟨i,h⟩ (follow f q (a.read ⟨i,h⟩)) else a))
  | _, _ => none

def project (names : Names) (old : Raw N) (w : Change N) : Raw N :=
  match Partition.cut names [] w.1 with
  | (p,[]) => follow (fun r => w.2.bind (overlap r)) p old
  | (p,k :: _) => follow id (p ++ [k]) old

abbrev SupplyPair (N : Type) := Raw N × Data N

def put (names : Names) (s : SupplyPair N × Raw N) (w : Change N) :=
  (Partition.put names s.1 w, project names s.2 w)

variable (names : Names) (s : SupplyPair N) (u v : List (Change N)) (r : Raw N)

theorem projection :
    u.foldl (put names) (s,r) =
      (u.foldl (Partition.put names) s,u.foldl (project names) r) := by
  induction u generalizing s r with
  | nil => rfl
  | cons w u ih => exact ih _ _

-- The proposal has already passed through the protection join. A grant
-- can use the original or a fallback. Only the former has an old owner.
def select (rule : Interpretation N) (src proposal entry : Raw N)
    (protectedHere connected : Bool) : Raw N × Bool :=
  match entry with
  | some v => (some v,(Field.read rule src).isSome)
  | none => if protectedHere || connected then (proposal,true) else (none,false)

def fromOrigin (live reserved : Names) (has : Addr → Bool) :
    Names where
  keys p :=
    let r := reserved p
    r.overlay ⟨r.toDomain,fun k _ => if has (p ++ [.key k]) then (live p).read k else some ()⟩
  slot p i := live.slot p i || (reserved.slot p i && !has (p ++ [.index i]))

#print axioms projection
end Wave.StepWave.Form.Origin
