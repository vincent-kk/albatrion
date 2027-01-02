import Wave.Algebra.Value.Protection.Join
import Wave.StepWave.Tree.Protection.Basic

namespace Wave.StepWave.Tree.Protection.Joint

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel)
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)

-- Each occurrence is expressed in root coordinates. A retained path
-- includes its containers. In particular this uses the current arity
-- of every enclosing array. Combined.lock distinguishes protected arrays from routes.
def enclose (mark : Mask) : Addr → Mask
  | [] => mark
  | k :: p => fun q => match q with
    | [] => true
    | j :: rest => match k,j with
      | .key a,.key b => (a == b) && enclose mark p rest
      | .index a,.index b => (a == b) && enclose mark p rest
      | _,_ => false

variable {N X I J : Type} {C : Channel N}

theorem subset (r : Raw N) (mark : Mask) : Keeps (mix mark r none) r := by
  intro p
  induction p generalizing r mark with
  | nil =>
    cases h : mark [] with
    | false => rw [unmarked _ _ _ h]; intro h; contradiction
    | true =>
      intro _
      rw [top _ _ _ h]
      cases probe r [] <;> rfl
  | cons k p ih =>
    cases h : mark [] with
    | false =>
      rw [unmarked _ _ _ h]
      simp [support,Wave.Algebra.Value.Observation.empty]
    | true =>
      rw [congrFun (shift _ k) p,tail,tail,down _ _ _ _ h]
      have absent : child (none : Raw N) k = none := Wave.Algebra.Value.Observation.empty [k]
      rw [absent]
      cases a : admits r k with
      | false => simp [support,Wave.Algebra.Value.Observation.empty]
      | true => exact ih _ _

theorem at_owner (r : Raw N) (p : Addr) (mark : Mask) :
    (read? (mix (enclose mark p) r none) p).join = mix mark (read? r p).join none := by
  induction p generalizing r with
  | nil => rfl
  | cons k p ih =>
    have e : (fun q => enclose mark (k :: p) (k :: q)) = enclose mark p := by
      funext q
      cases k <;> simp [enclose]
    rw [show k :: p = [k] ++ p from rfl, read_join_append, read_join_append r]
    change (read? (child (mix (enclose mark (k::p)) r none) k) p).join =
      mix mark (read? (child r k) p).join none
    rw [down _ _ _ _ rfl,e]
    have no : child (none : Raw N) k = none := Wave.Algebra.Value.Observation.empty [k]
    rw [no]
    cases a : admits r k with
    | true => exact ih _
    | false => simp [blocked _ _ a,Wave.Algebra.Value.Observation.empty]

variable (m : Model N X I J C) (t : Frame N X I J C)

def claim (k : String) :=
  let p := m.addr t.1.shape k
  if t.1.held k && support t.1.root p then
    mix (enclose (mask t.1 t.2 k) p) t.1.root none
  else none

def join (keys : List String) := (keys.map (claim m t)).foldr fill none

theorem compatible (keys : List String) :
    ∀ v ∈ keys.map (claim m t), Keeps v t.1.root := by
  intro v h
  obtain ⟨k,_,rfl⟩ := List.mem_map.mp h
  unfold claim
  dsimp only
  split
  · exact subset _ _
  · simp [Keeps,support,Wave.Algebra.Value.Observation.empty]

theorem order (a b : List String) (same : ∀ k, k ∈ a ↔ k ∈ b) :
    join m t a = join m t b := by
  apply same_members _ _ _ (compatible m t a)
  intro v
  simp only [List.mem_map,same]

theorem simultaneous (keys : List String) (proposal : Raw N) :
    (∀ k ∈ keys, Keeps (claim m t k) (fill (join m t keys) proposal)) ∧
    (fill (join m t keys) proposal = proposal ↔
      ∀ k ∈ keys, Keeps (claim m t k) proposal) := by
  have th := together proposal _ _ (compatible m t keys)
  simpa only [join,List.forall_mem_map] using th

theorem local_result (keys : List String) (proposal : Raw N) (k : String) (mem : k ∈ keys)
    (held : t.1.held k = true) :
    let p := m.addr t.1.shape k
    let old := mix (mask t.1 t.2 k) (read? t.1.root p).join none
    Keeps old (read? (fill (join m t keys) proposal) p).join := by
  intro p old
  cases hit : (read? t.1.root p).join with
  | none => simp [old,hit,Keeps,support,Wave.Algebra.Value.Observation.empty]
  | some v =>
    have kept := (simultaneous m t keys proposal).1 k mem
    have eq : (read? (claim m t k) p).join = old := by
      have yes : support t.1.root p = true := by simp [support,hit]
      change (read? (if t.1.held k && support t.1.root p then _ else _) p).join = _
      rw [ite_eq_left (by simp [held,yes])]
      exact at_owner _ _ _
    rw [← eq]
    intro q h
    have seen : support (claim m t k) (p ++ q) = true := by
      unfold support
      rw [read_join_append]
      exact h
    have test := kept _ seen
    unfold probe at test
    rw [read_join_append,read_join_append (claim m t k)] at test
    exact test

#print axioms subset
#print axioms at_owner
#print axioms compatible
#print axioms order
#print axioms simultaneous
#print axioms local_result

end Wave.StepWave.Tree.Protection.Joint
