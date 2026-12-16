import AutomatonModel.Engine.LayerProofs

namespace AutomatonModel.Engine
open Shape (Slot)

def Budget.WithinLimits (budget : Budget) : Prop :=
  ∀ entry ∈ budget.history,
    entry.count.chain ≤ Budget.chainLimit ∧ countGroup budget.history entry.group ≤ Budget.spreadLimit

private theorem countGroup_append (a b : List Admission) (group : Origin × AuthoredRule) :
    countGroup (a ++ b) group = countGroup a group + countGroup b group := by
  simp only [countGroup, List.filter_append, List.length_append]

private theorem countGroup_zero_or_member (history : List Admission) (group : Origin × AuthoredRule) :
    countGroup history group = 0 ∨ ∃ entry ∈ history, entry.group = group := by
  by_cases empty : (history.filter (·.group == group)) = []
  · exact Or.inl (by simp [countGroup, empty])
  · obtain ⟨entry, present⟩ := List.exists_mem_of_ne_nil _ empty
    exact Or.inr ⟨entry, (List.mem_filter.mp present).1, beq_iff_eq.mp (List.mem_filter.mp present).2⟩

private theorem proposed_fits (budget : Budget) (batch : List Admission)
    (none : (budget.violations batch).isEmpty = true) (entry : Admission) (mem : entry ∈ batch) :
    entry.count.chain ≤ Budget.chainLimit ∧
      countGroup budget.history entry.group + countGroup batch entry.group ≤ Budget.spreadLimit := by
  have empty := List.filterMap_eq_nil_iff.mp (List.isEmpty_iff.mp none) entry (List.mem_mergeSort.mpr mem)
  by_cases chain : entry.count.chain ≤ Budget.chainLimit <;>
    by_cases spread : countGroup budget.history entry.group + countGroup batch entry.group ≤ Budget.spreadLimit
  · exact ⟨chain, spread⟩
  · have excess := Nat.lt_of_not_ge spread
    simp [excess] at empty
  · have excess := Nat.lt_of_not_ge chain
    simp [excess] at empty
  · have excess := Nat.lt_of_not_ge chain
    simp [excess] at empty

theorem Budget.admit_within (budget next : Budget) (members : List Reaction)
    (valid : budget.WithinLimits) (admitted : budget.admit members = .ok next) :
    next.WithinLimits := by
  unfold Budget.admit at admitted
  dsimp only at admitted
  split at admitted
  · cases admitted; exact valid
  · split at admitted
    · rename_i accepted
      cases admitted
      intro entry listed
      change entry ∈ members.map budget.prepare ++ budget.history at listed
      rw [countGroup_append]
      change _ ∧ countGroup (members.map budget.prepare) entry.group +
        countGroup budget.history entry.group ≤ Budget.spreadLimit
      rcases List.mem_append.mp listed with proposed | old
      · have fits := proposed_fits budget (members.map budget.prepare) accepted entry proposed
        exact ⟨fits.1, by omega⟩
      · have held := valid entry old
        refine ⟨held.1, ?_⟩
        rcases countGroup_zero_or_member (members.map budget.prepare) entry.group with zero | other
        · simpa [zero] using held.2
        · obtain ⟨entry', inBatch, group⟩ := other
          have fits := (proposed_fits budget (members.map budget.prepare) accepted entry' inBatch).2
          rw [group] at fits
          omega
    · contradiction

theorem Budget.refusal_names_overflow (budget : Budget) (members : List Reaction)
    (reports : List BudgetViolation) (failure : budget.admit members = .error reports) :
    reports ≠ [] ∧ ∀ report, report ∈ reports ↔
      ∃ member ∈ members,
        let proposed := budget.prepare member
        let chain := Budget.chainLimit < proposed.count.chain
        let spread := Budget.spreadLimit < countGroup budget.history proposed.group +
          countGroup (members.map budget.prepare) proposed.group
        report = ⟨member.rule, proposed.count.origin, decide chain, decide spread⟩ ∧ (chain ∨ spread) := by
  unfold Budget.admit at failure
  dsimp only at failure
  split at failure
  · contradiction
  · split at failure
    · contradiction
    · rename_i nonempty
      cases failure
      refine ⟨fun empty => nonempty (List.isEmpty_iff.mpr empty), ?_⟩
      intro report
      unfold Budget.violations
      rw [List.mem_filterMap]
      constructor
      · rintro ⟨entry, present, check⟩
        obtain ⟨member, input, rfl⟩ := List.mem_map.mp (List.mem_mergeSort.mp present)
        refine ⟨member, input, ?_⟩
        dsimp only at check ⊢
        split at check
        · rename_i over
          exact ⟨(Option.some.inj check).symm, by simpa using over⟩
        · contradiction
      · rintro ⟨member, present, promised⟩
        refine ⟨budget.prepare member, List.mem_mergeSort.mpr (List.mem_map.mpr ⟨member, present, rfl⟩), ?_⟩
        dsimp only at promised ⊢
        rw [promised.1]
        have over : (decide (Budget.chainLimit < (budget.prepare member).count.chain) ||
          decide (Budget.spreadLimit < countGroup budget.history (budget.prepare member).group +
            countGroup (members.map budget.prepare) (budget.prepare member).group)) = true := by
          simpa using promised.2
        rw [over]
        rfl

theorem Budget.admit_history (budget next : Budget) (members : List Reaction)
    (admitted : budget.admit members = .ok next) :
    next.history = members.map budget.prepare ++ budget.history := by
  unfold Budget.admit at admitted
  dsimp only at admitted
  split at admitted
  · rename_i empty
    cases admitted
    rw [List.isEmpty_iff.mp empty]
    rfl
  · split at admitted
    · cases admitted
      rfl
    · contradiction

private theorem filter_partition_length (entries : List Admission) (group : Origin × AuthoredRule) :
    entries.length = countGroup entries group + (entries.filter (·.group != group)).length := by
  induction entries with
  | nil => rfl
  | cons head rest ih =>
    by_cases same : head.group = group
    · simp [countGroup, same]
      change rest.length + 1 = countGroup rest group + 1 + (rest.filter (·.group != group)).length
      omega
    · simp [countGroup, same, beq_iff_eq]
      change rest.length + 1 = countGroup rest group + ((rest.filter (·.group != group)).length + 1)
      omega

/-- Every operation with a finite cover of its origin groups admits at most 512 firings per group. -/
theorem Budget.history_length_le (budget : Budget) (groups : List (Origin × AuthoredRule))
    (valid : budget.WithinLimits) (cover : ∀ e ∈ budget.history, e.group ∈ groups) :
    budget.history.length ≤ Budget.spreadLimit * groups.length := by
  induction groups generalizing budget with
  | nil =>
    cases recorded : budget.history with
    | nil => simp
    | cons e rest =>
      have impossible := cover e (by rw [recorded]; exact List.mem_cons_self)
      cases impossible
  | cons group rest ih =>
    let reduced := { budget with history := budget.history.filter (·.group != group) }
    have bounded : reduced.WithinLimits := by
      intro entry present
      have held := valid entry (List.mem_filter.mp present).1
      refine ⟨held.1, Nat.le_trans ?_ held.2⟩
      unfold countGroup
      change ((budget.history.filter (·.group != group)).filter (·.group == entry.group)).length ≤ _
      rw [List.filter_filter]
      have commute : (fun e : Admission => (e.group != group) && (e.group == entry.group)) =
          (fun e => (e.group == entry.group) && (e.group != group)) := by
        funext e
        exact Bool.and_comm _ _
      rw [← commute, ← List.filter_filter]
      exact List.length_filter_le _ _
    have others (e : Admission) (present : e ∈ reduced.history) : e.group ∈ rest := by
      rcases List.mem_cons.mp (cover e (List.mem_filter.mp present).1) with equal | later
      · have different := (List.mem_filter.mp present).2
        simp [equal] at different
      · exact later
    have fewer := ih reduced bounded others
    have groupCap : countGroup budget.history group ≤ Budget.spreadLimit := by
      rcases countGroup_zero_or_member budget.history group with zero | ⟨e, present, same⟩
      · simp [zero]
      · simpa only [same] using (valid e present).2
    rw [filter_partition_length budget.history group, List.length_cons, Nat.mul_succ]
    change countGroup budget.history group + reduced.history.length ≤ _
    omega

def Ancestry.chainAt (ancestry : Ancestry) (rule : AuthoredRule) : Nat :=
  ((ancestry.lookup rule).map LineageCount.chain).getD 0

private theorem lookup_without_other (rows : Ancestry) (key other : AuthoredRule) (different : key ≠ other) :
    (rows.filter (·.1 != other)).lookup key = rows.lookup key := by
  induction rows with
  | nil => rfl
  | cons row rest ih =>
    obtain ⟨id, count⟩ := row
    by_cases removed : id = other
    · subst id
      have no : (key == other) = false := by simpa using different
      simp only [List.filter_cons, bne_self_eq_false, Bool.false_eq_true, ite_false, List.lookup_cons, no]
      exact ih
    · have keep : (id != other) = true := by simpa using removed
      simp only [List.filter_cons, keep, ite_true, List.lookup_cons, ih]

private theorem Ancestry.join_one (before : Ancestry) (rule key : AuthoredRule) (count : LineageCount) :
    (before.join [(rule, count)]).chainAt key =
      if key = rule then max (before.chainAt key) count.chain else before.chainAt key := by
  unfold Ancestry.join Ancestry.chainAt
  dsimp only
  simp only [List.foldl_cons, List.foldl_nil, List.lookup_cons]
  by_cases same : key = rule
  · subst key
    cases before.lookup rule <;> simp
  · have different : (key == rule) = false := by simpa using same
    simp [different, same, lookup_without_other before key rule same]

/-- The size of a count vector measures progress on any one causal branch. -/
def Ancestry.height (ancestry : Ancestry) (rules : List AuthoredRule) : Nat :=
  (rules.map ancestry.chainAt).sum

def Ancestry.Advances (before after : Ancestry) (rules : List AuthoredRule) : Prop :=
  (∀ rule ∈ rules, before.chainAt rule ≤ after.chainAt rule) ∧
    ∃ rule ∈ rules, before.chainAt rule < after.chainAt rule

theorem Budget.charge_advances_causal_height (budget : Budget) (reaction : Reaction)
    (rules : List AuthoredRule) (authored : reaction.rule.2 ∈ rules) :
    let inherited := budget.atLineage reaction.lineage
    inherited.Advances (inherited.join [(reaction.rule.2, (budget.prepare reaction).count)]) rules := by
  dsimp only
  let inherited := budget.atLineage reaction.lineage
  have advances : inherited.chainAt reaction.rule.2 + 1 = (budget.prepare reaction).count.chain := rfl
  constructor
  · intro key _
    rw [Ancestry.join_one]
    split
    · exact Nat.le_max_left _ _
    · exact Nat.le_refl _
  · refine ⟨reaction.rule.2, authored, ?_⟩
    rw [Ancestry.join_one, ite_eq_left rfl, ← advances]
    exact Nat.lt_of_lt_of_le (Nat.lt_succ_self _) (Nat.le_max_right _ _)

private theorem height_le (a b : Ancestry) (rules : List AuthoredRule)
    (mono : ∀ rule ∈ rules, a.chainAt rule ≤ b.chainAt rule) :
    a.height rules ≤ b.height rules := by
  induction rules with
  | nil => exact Nat.le_refl _
  | cons rule rest ih =>
    exact Nat.add_le_add (mono rule List.mem_cons_self) (ih (fun r member => mono r (List.mem_cons_of_mem _ member)))

theorem Ancestry.Advances.height_lt {a b : Ancestry} {rules : List AuthoredRule}
    (advances : a.Advances b rules) : a.height rules < b.height rules := by
  induction rules with
  | nil => obtain ⟨_, member, _⟩ := advances.2; cases member
  | cons rule rest ih =>
    obtain ⟨changed, member, grows⟩ := advances.2
    have tail : ∀ r ∈ rest, a.chainAt r ≤ b.chainAt r :=
      fun r present => advances.1 r (List.mem_cons_of_mem _ present)
    change a.chainAt rule + a.height rest < b.chainAt rule + b.height rest
    rcases List.mem_cons.mp member with rfl | later
    · exact Nat.add_lt_add_of_lt_of_le grows (height_le a b rest tail)
    · exact Nat.add_lt_add_of_le_of_lt (advances.1 rule List.mem_cons_self)
        (ih ⟨tail, changed, later, grows⟩)

private theorem height_under_limit (rules : List AuthoredRule) (ancestry : Ancestry)
    (atMost : ∀ rule ∈ rules, ancestry.chainAt rule ≤ Budget.chainLimit) :
    ancestry.height rules ≤ Budget.chainLimit * rules.length := by
  induction rules with
  | nil => exact Nat.le_refl _
  | cons rule rest ih =>
    change ancestry.chainAt rule + ancestry.height rest ≤ Budget.chainLimit * (rest.length + 1)
    rw [Nat.mul_succ, Nat.add_comm (ancestry.chainAt rule)]
    exact Nat.add_le_add (ih (fun r member => atMost r (List.mem_cons_of_mem _ member)))
      (atMost rule List.mem_cons_self)

/-- A path whose successful charges advance the count vector has bounded depth. -/
theorem causal_height_bound (rules : List AuthoredRule) (trail : List Ancestry)
    (causal : trail.Pairwise (Ancestry.Advances · · rules))
    (bounds : ∀ a ∈ trail, ∀ rule ∈ rules, a.chainAt rule ≤ Budget.chainLimit) :
    trail.length ≤ Budget.chainLimit * rules.length + 1 := by
  have heightFrom : ∀ tail (first : Ancestry),
      (first :: tail).Pairwise (Ancestry.Advances · · rules) →
      (∀ a ∈ first :: tail, ∀ rule ∈ rules, a.chainAt rule ≤ Budget.chainLimit) →
      first.height rules + tail.length ≤ Budget.chainLimit * rules.length := by
    intro tail
    induction tail with
    | nil =>
      intro first _ bounded
      exact height_under_limit rules first (bounded first List.mem_cons_self)
    | cons next rest ih =>
      intro first chain bounded
      have ordered := List.pairwise_cons.mp chain
      have less := (ordered.1 next List.mem_cons_self).height_lt
      have other := ih next ordered.2 (fun a mem => bounded a (List.mem_cons_of_mem _ mem))
      simp only [List.length_cons]
      omega
  cases trail with
  | nil => simp
  | cons lead rest =>
    have covered := heightFrom rest lead causal bounds
    simp only [List.length_cons]
    omega

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.Budget.admit_within' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Budget.admit_within

/-- info: 'AutomatonModel.Engine.Budget.refusal_names_overflow' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Budget.refusal_names_overflow

/-- info: 'AutomatonModel.Engine.Budget.history_length_le' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Budget.history_length_le
