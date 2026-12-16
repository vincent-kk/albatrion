import AutomatonModel.Engine.StorageBounds

namespace AutomatonModel.Engine
open Shape (Slot)

theorem range_allocated (base count : Nat) :
    (Content.array (List.range' base count)).Valid (base + count) := by
  refine ⟨List.nodup_range', List.all_eq_true.mpr ?_⟩
  intro id member
  obtain ⟨offset, less, equal⟩ := List.mem_range'.mp member
  apply decide_eq_true
  simp only [Nat.one_mul] at equal
  omega

theorem Content.array_sublist {small large : List Nat} {bound : Nat}
    (h : small.Sublist large) (valid : (Content.array large).Valid bound) :
    (Content.array small).Valid bound :=
  ⟨valid.1.sublist h, List.all_eq_true.mpr fun n mem => List.all_eq_true.mp valid.2 n (h.subset mem)⟩

theorem appended_allocation {old : List Nat} {base count : Nat}
    (valid : (Content.array old).Valid base) :
    (Content.array (old ++ List.range' base count)).Valid (base + count) := by
  have fresh := range_allocated base count
  refine ⟨List.nodup_append.mpr ⟨valid.1, fresh.1, ?_⟩, List.all_eq_true.mpr ?_⟩
  · intro a ha b hb same
    have before : a < base := of_decide_eq_true (List.all_eq_true.mp valid.2 a ha)
    obtain ⟨offset, _, atBase⟩ := List.mem_range'.mp hb
    omega
  · intro n member
    rcases List.mem_append.mp member with oldMember | freshMember
    · have raised := valid.raise (Nat.le_add_right base count)
      exact List.all_eq_true.mp raised.2 n oldMember
    · exact List.all_eq_true.mp fresh.2 n freshMember

private theorem insert_nodup {items : List Nat} {n index : Nat} (fresh : n ∉ items) (unique : items.Nodup)
    (inside : index ≤ items.length) : (items.insertIdx index n).Nodup := by
  induction items generalizing index with
  | nil =>
    have eq : index = 0 := by simpa using inside
    subst index
    simp
  | cons first rest ih =>
    cases index with
    | zero => simpa [List.insertIdx_zero, List.nodup_cons] using And.intro fresh unique
    | succ index =>
      have firstUnique := List.nodup_cons.mp unique
      have restFresh : n ∉ rest := fun h => fresh (List.mem_cons_of_mem _ h)
      have insideRest : index ≤ rest.length := by simpa using inside
      rw [List.insertIdx]
      refine List.nodup_cons.mpr ⟨?_, ih restFresh firstUnique.2 insideRest⟩
      intro member
      rcases (List.mem_insertIdx insideRest).mp member with eq | oldMember
      · exact fresh (eq ▸ List.mem_cons_self)
      · exact firstUnique.1 oldMember

theorem inserted_allocation {items : List Nat} {base bound index : Nat}
    (valid : (Content.array items).Valid base) (fresh : base < bound) (inside : index ≤ items.length) :
    (Content.array (items.insertIdx index base)).Valid bound := by
  refine ⟨insert_nodup (fun h => ?_) valid.1 inside, List.all_eq_true.mpr ?_⟩
  · have impossible : base < base := of_decide_eq_true (List.all_eq_true.mp valid.2 base h)
    omega
  · intro n member
    apply decide_eq_true
    rcases (List.mem_insertIdx inside).mp member with same | old
    · omega
    · have smaller : n < base := of_decide_eq_true (List.all_eq_true.mp valid.2 n old)
      omega

private theorem array_tail_valid {ids : List Nat} {next : Nat}
    (valid : (Content.array ids).Valid next) : (Content.array ids.tail).Valid next :=
  Content.array_sublist (List.tail_sublist _) valid

mutual
theorem Tree.claimsWithin_allocated (tree : Tree) (members : Slot → List Nat) (slot : Slot) (start : Nat)
    (existing : ∀ array, (Content.array (members array)).Valid start) :
    start ≤ (tree.claimsWithin members slot start).2 ∧
      ∀ e ∈ (tree.claimsWithin members slot start).1, e.2.Valid (tree.claimsWithin members slot start).2 := by
  cases tree with
  | cyclic => simp [Tree.claimsWithin]
  | leaf value =>
    simp [Tree.claimsWithin, Content.Valid]
  | obj entries =>
    have below := Tree.entries_allocated entries members slot start existing
    cases h : Tree.entryClaims members slot start entries with
    | mk claims last =>
      rw [h] at below
      simp only [Tree.claimsWithin, h]
      refine ⟨below.1, ?_⟩
      intro e he
      rcases List.mem_cons.mp he with eq | rest
      · subst e
        trivial
      · exact below.2 _ rest
  | arr items =>
    have below := Tree.items_allocated items members slot start (members slot) existing (existing slot)
    cases h : Tree.itemClaims members slot start items (members slot) with
    | mk claims pair =>
      obtain ⟨last, order⟩ := pair
      rw [h] at below
      simp only [Tree.claimsWithin, h]
      refine ⟨below.1, ?_⟩
      intro e he
      rcases List.mem_cons.mp he with eq | rest
      · subst e
        exact below.2.2.1
      · exact below.2.1 _ rest

theorem Tree.entries_allocated (entries : List (String × Tree)) (members : Slot → List Nat) (slot : Slot)
    (start : Nat) (existing : ∀ array, (Content.array (members array)).Valid start) :
    start ≤ (Tree.entryClaims members slot start entries).2 ∧
      ∀ e ∈ (Tree.entryClaims members slot start entries).1,
        e.2.Valid (Tree.entryClaims members slot start entries).2 := by
  cases entries with
  | nil => simp [Tree.entryClaims]
  | cons entry rest =>
    obtain ⟨key, tree⟩ := entry
    simp only [Tree.entryClaims]
    split
    · exact Tree.entries_allocated rest members slot start existing
    · have head := Tree.claimsWithin_allocated tree members (.prop slot key) start existing
      cases hh : Tree.claimsWithin members (.prop slot key) start tree with
      | mk first mid =>
        rw [hh] at head
        have tail := Tree.entries_allocated rest members slot mid (fun a => (existing a).raise head.1)
        cases ht : Tree.entryClaims members slot mid rest with
        | mk more last =>
          rw [ht] at tail
          refine ⟨Nat.le_trans head.1 tail.1, ?_⟩
          intro e he
          rcases List.mem_append.mp he with left | right
          · exact (head.2 _ left).raise tail.1
          · exact tail.2 _ right

theorem Tree.items_allocated (items : List Tree) (members : Slot → List Nat) (slot : Slot)
    (start : Nat) (prior : List Nat) (existing : ∀ array, (Content.array (members array)).Valid start)
    (available : (Content.array prior).Valid start) :
    let result := Tree.itemClaims members slot start items prior
    start ≤ result.2.1 ∧ (∀ e ∈ result.1, e.2.Valid result.2.1) ∧
      (Content.array result.2.2).Valid result.2.1 ∧
      ∀ n ∈ result.2.2, n ∈ prior ∨ start ≤ n := by
  cases items with
  | nil => simp [Tree.itemClaims, Content.Valid]
  | cons tree rest =>
    let number := prior.headD start
    let reserved := if prior.isEmpty then start + 1 else start
    have reserve : start ≤ reserved := by dsimp [reserved]; split <;> omega
    have bound : number < reserved := by
      cases prior with
      | nil => simp [number, reserved]
      | cons old tail =>
        exact of_decide_eq_true (List.all_eq_true.mp available.2 _ List.mem_cons_self)
    have head := Tree.claimsWithin_allocated tree members (.item slot number) reserved
      (fun a => (existing a).raise reserve)
    cases hh : Tree.claimsWithin members (.item slot number) reserved tree with
    | mk first mid =>
      rw [hh] at head
      have advances := Nat.le_trans reserve head.1
      have tail := Tree.items_allocated rest members slot mid prior.tail
        (fun a => (existing a).raise advances) ((array_tail_valid available).raise advances)
      cases ht : Tree.itemClaims members slot mid rest prior.tail with
      | mk more pair =>
        obtain ⟨last, order⟩ := pair
        rw [ht] at tail
        dsimp only at tail
        have combined : Tree.itemClaims members slot start (tree :: rest) prior =
            (first ++ more, last, number :: order) := by
          unfold Tree.itemClaims
          change (let (left, after) := tree.claimsWithin members (.item slot number) reserved
                  let (right, final, ids) := Tree.itemClaims members slot after rest prior.tail
                  (left ++ right, final, number :: ids)) = _
          rw [hh]
          dsimp only
          rw [ht]
        rw [combined]
        dsimp only
        refine ⟨Nat.le_trans advances tail.1, ?_, ?_, ?_⟩
        · intro e he
          rcases List.mem_append.mp he with left | right
          · exact (head.2 _ left).raise tail.1
          · exact tail.2.1 _ right
        · have rem := tail.2.2.1
          refine ⟨List.nodup_cons.mpr ⟨?_, rem.1⟩, ?_⟩
          · intro mem
            rcases tail.2.2.2 number mem with previous | new
            · cases prior with
              | nil => simp at previous
              | cons old rest => exact (List.nodup_cons.mp available.1).1 previous
            · omega
          · apply List.all_eq_true.mpr
            intro n hn
            rcases List.mem_cons.mp hn with eq | remMember
            · subst n
              exact decide_eq_true (by omega)
            · exact List.all_eq_true.mp rem.2 n remMember
        · intro n hn
          rcases List.mem_cons.mp hn with eq | mem
          · subst n
            cases prior with
            | nil => exact Or.inr (Nat.le_refl _)
            | cons old rest => exact Or.inl List.mem_cons_self
          · rcases tail.2.2.2 n mem with old | new
            · exact Or.inl ((List.tail_sublist prior).subset old)
            · exact Or.inr (Nat.le_trans advances new)
end

mutual
theorem Tree.allocation_monotone (tree : Tree) (members : Slot → List Nat) (slot : Slot) (next : Nat) :
    next ≤ (tree.claimsWithin members slot next).2 := by
  cases tree with
  | cyclic | leaf => exact Nat.le_refl _
  | obj fields => exact Tree.entryAllocation_monotone fields members slot next
  | arr items => exact Tree.itemAllocation_monotone items members slot next (members slot)

theorem Tree.entryAllocation_monotone (fields : List (String × Tree)) (members : Slot → List Nat)
    (slot : Slot) (next : Nat) : next ≤ (Tree.entryClaims members slot next fields).2 := by
  cases fields with
  | nil => exact Nat.le_refl _
  | cons field rest =>
    obtain ⟨key, tree⟩ := field
    simp only [Tree.entryClaims]
    split
    · exact Tree.entryAllocation_monotone rest members slot next
    · exact Nat.le_trans (tree.allocation_monotone members (.prop slot key) next)
        (Tree.entryAllocation_monotone rest members slot _)

theorem Tree.itemAllocation_monotone (items : List Tree) (members : Slot → List Nat)
    (slot : Slot) (next : Nat) (prior : List Nat) :
    next ≤ (Tree.itemClaims members slot next items prior).2.1 := by
  cases items with
  | nil => exact Nat.le_refl _
  | cons tree rest =>
    let reserved := if prior.isEmpty then next + 1 else next
    have raised : next ≤ reserved := by dsimp [reserved]; split <;> omega
    exact Nat.le_trans (Nat.le_trans raised (tree.allocation_monotone members (.item slot (prior.headD next)) reserved))
      (Tree.itemAllocation_monotone rest members slot _ prior.tail)
end

/-- A claim may carry an old number only from the order of its own array. -/
def EntriesRespect (members : Slot → List Nat) (start : Nat) (claims : List (Slot × Content)) : Prop :=
  ∀ array order, (array, Content.array order) ∈ claims → ∀ n ∈ order, n ∈ members array ∨ start ≤ n

theorem EntriesRespect.lower {members : Slot → List Nat} {old current : Nat} {claims : List (Slot × Content)}
    (claimsRespect : EntriesRespect members current claims) (lower : old ≤ current) :
    EntriesRespect members old claims := by
  intro array order present n member
  exact (claimsRespect array order present n member).imp_right (Nat.le_trans lower)

theorem EntriesRespect.append {members : Slot → List Nat} {start : Nat} {left right : List (Slot × Content)}
    (front : EntriesRespect members start left) (back : EntriesRespect members start right) :
    EntriesRespect members start (left ++ right) := by
  intro array order present n member
  exact (List.mem_append.mp present).elim
    (fun h => front array order h n member) (fun h => back array order h n member)

mutual
theorem Tree.claimsWithin_respect (tree : Tree) (members : Slot → List Nat) (slot : Slot) (start : Nat)
    (existing : ∀ array, (Content.array (members array)).Valid start) :
    EntriesRespect members start (tree.claimsWithin members slot start).1 := by
  cases tree with
  | cyclic => simp [Tree.claimsWithin, EntriesRespect]
  | leaf => simp [Tree.claimsWithin, EntriesRespect]
  | obj entries =>
    have below := Tree.entries_respect entries members slot start existing
    generalize h : Tree.entryClaims members slot start entries = result at below
    cases result
    simp only [Tree.claimsWithin, h]
    intro array order present n member
    rcases List.mem_cons.mp present with equal | rest
    · simp at equal
    · exact below array order rest n member
  | arr items =>
    have below := Tree.items_respect items members slot start (members slot) existing (existing slot)
    have ids := (Tree.items_allocated items members slot start (members slot) existing (existing slot)).2.2.2
    generalize h : Tree.itemClaims members slot start items (members slot) = result at below ids
    obtain ⟨claims, next, indices⟩ := result
    simp only [Tree.claimsWithin, h]
    intro array order present n member
    rcases List.mem_cons.mp present with equal | rest
    · obtain ⟨rfl, same⟩ := Prod.mk.inj equal
      cases same
      exact ids n member
    · exact below array order rest n member

theorem Tree.entries_respect (entries : List (String × Tree)) (members : Slot → List Nat)
    (slot : Slot) (start : Nat) (existing : ∀ array, (Content.array (members array)).Valid start) :
    EntriesRespect members start (Tree.entryClaims members slot start entries).1 := by
  cases entries with
  | nil => simp [Tree.entryClaims, EntriesRespect]
  | cons entry rest =>
    obtain ⟨key, tree⟩ := entry
    simp only [Tree.entryClaims]
    split
    · exact Tree.entries_respect rest members slot start existing
    · let first := tree.claimsWithin members (.prop slot key) start
      have raised := (tree.claimsWithin_allocated members (.prop slot key) start existing).1
      have head := Tree.claimsWithin_respect tree members (.prop slot key) start existing
      have tail := Tree.entries_respect rest members slot first.2 (fun a => (existing a).raise raised)
      exact head.append (tail.lower raised)

theorem Tree.items_respect (items : List Tree) (members : Slot → List Nat) (slot : Slot)
    (start : Nat) (prior : List Nat) (existing : ∀ array, (Content.array (members array)).Valid start)
    (available : (Content.array prior).Valid start) :
    EntriesRespect members start (Tree.itemClaims members slot start items prior).1 := by
  cases items with
  | nil => simp [Tree.itemClaims, EntriesRespect]
  | cons tree rest =>
    let number := prior.headD start
    let reserved := if prior.isEmpty then start + 1 else start
    have raised : start ≤ reserved := by dsimp [reserved]; split <;> omega
    let first := tree.claimsWithin members (.item slot number) reserved
    have enlarged := (tree.claimsWithin_allocated members (.item slot number) reserved
      (fun a => (existing a).raise raised)).1
    have head := Tree.claimsWithin_respect tree members (.item slot number) reserved
      (fun a => (existing a).raise raised)
    have advances := Nat.le_trans raised enlarged
    have tail := Tree.items_respect rest members slot first.2 prior.tail
      (fun a => (existing a).raise advances) ((array_tail_valid available).raise advances)
    exact (head.lower raised).append (tail.lower advances)
end

theorem Tree.claims_allocated (tree : Tree) (slot : Slot) (start : Nat) :
    start ≤ (tree.claims slot start).2 ∧
      ∀ e ∈ (tree.claims slot start).1, e.2.Valid (tree.claims slot start).2 :=
  tree.claimsWithin_allocated (fun _ => []) slot start (by simp [Content.Valid])

theorem State.claim_clock (s : State) (slot : Slot) (content : Content) (cause wave : Nat) :
    (s.claim slot content cause wave).clock = s.clock := by
  unfold State.claim
  split
  · rfl
  · split <;> rfl

theorem State.claim_nextItem (s : State) (slot : Slot) (content : Content) (cause wave : Nat) :
    (s.claim slot content cause wave).nextItem = s.nextItem := by
  unfold State.claim
  split
  · rfl
  · split <;> rfl

theorem State.install_bounds (s : State) (claims : List (Slot × Content)) (cause wave : Nat)
    (h : s.Bounded) (date : cause ≤ s.clock)
    (available : ∀ e ∈ claims, e.2.Valid s.nextItem) :
    (s.install claims cause wave).Bounded ∧
      (s.install claims cause wave).clock = s.clock ∧
      (s.install claims cause wave).nextItem = s.nextItem := by
  induction claims generalizing s with
  | nil => exact ⟨h, rfl, rfl⟩
  | cons e rest ih =>
    obtain ⟨slot, content⟩ := e
    let next := s.claim slot content cause wave
    have clock : next.clock = s.clock := State.claim_clock _ _ _ _ _
    have allocation : next.nextItem = s.nextItem := State.claim_nextItem _ _ _ _ _
    have valid := s.claim_bounded h slot content cause wave date (available _ List.mem_cons_self)
    have result := ih next valid (clock ▸ date) (fun e mem =>
      allocation ▸ available e (List.mem_cons_of_mem _ mem))
    exact ⟨result.1, result.2.1.trans clock, result.2.2.trans allocation⟩

theorem State.fill_bounds (s : State) (slot : Slot) (cause wave : Nat) (h : s.Bounded)
    (date : cause ≤ s.clock) (filled : State) (target : Slot)
    (found : s.fill slot cause wave = some (filled, target)) :
    filled.Bounded ∧ filled.clock = s.clock ∧ s.nextItem ≤ filled.nextItem := by
  unfold State.fill at found
  split at found
  · rename_i array index
    dsimp only at found
    split at found
    · cases found
      exact ⟨h, rfl, Nat.le_refl _⟩
    · split at found
      · simp at found
      · have eq := congrArg Prod.fst (Option.some.inj found)
        dsimp only at eq
        rw [← eq]
        let count := index + 1 - (s.members array).length
        let added := List.range' s.nextItem count
        let allocated := { s with nextItem := s.nextItem + added.length }
        let grown := allocated.claim array (.array (s.members array ++ added)) cause wave
        have order : (Content.array (s.members array ++ added)).Valid allocated.nextItem := by
          change (Content.array (s.members array ++ List.range' s.nextItem count)).Valid
            (s.nextItem + (List.range' s.nextItem count).length)
          rw [List.length_range']
          exact appended_allocation (s.members_bounded h array)
        have growBounds := allocated.claim_bounded
          (h.raise _ s.clock (Nat.le_add_right _ _) (Nat.le_refl _)) array _ cause wave date order
        have growClock : grown.clock = s.clock := State.claim_clock _ _ _ _ _
        have growNext : grown.nextItem = allocated.nextItem := State.claim_nextItem _ _ _ _ _
        have result := grown.install_bounds (added.map (fun k => (.item array k, .scalar none)))
          cause wave growBounds (growClock ▸ date) (by
            intro e member
            obtain ⟨id, _, eq⟩ := List.mem_map.mp member
            subst e
            trivial)
        refine ⟨result.1, result.2.1.trans growClock, ?_⟩
        have items := result.2.2.trans growNext
        change s.nextItem ≤ (grown.install _ _ _).nextItem
        rw [items]
        exact Nat.le_add_right _ _
  · cases found
    exact ⟨h, rfl, Nat.le_refl _⟩

end AutomatonModel.Engine
