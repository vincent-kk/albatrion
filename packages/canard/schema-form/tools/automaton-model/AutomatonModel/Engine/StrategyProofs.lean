import AutomatonModel.Engine.FixedProofs
import AutomatonModel.Engine.LayerProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem Form.terminalVotes_independent (F : Form) (selected reordered : List Nat)
    (same : ∀ id, id ∈ selected ↔ id ∈ reordered) :
    F.terminalVotes selected = F.terminalVotes reordered := by
  have vote (v : Option Bool) :
      (selected.map (fun i => (F.declarations[i]?).bind Declaration.strategyVote)).contains v =
      (reordered.map (fun i => (F.declarations[i]?).bind Declaration.strategyVote)).contains v := by
    apply Bool.eq_iff_iff.mpr
    simp only [List.contains_iff_mem, List.mem_map]
    constructor
    · rintro ⟨id, mem, reads⟩
      exact ⟨id, (same id).mp mem, reads⟩
    · rintro ⟨id, mem, reads⟩
      exact ⟨id, (same id).mpr mem, reads⟩
  unfold Form.terminalVotes terminalVote
  rw [vote (some true), vote (some false)]

theorem Form.terminal_strategy_independent (F : Form) (pattern : Pattern) (kind : Kind)
    (selected reordered : List Nat) (same : ∀ id, id ∈ selected ↔ id ∈ reordered) :
    (F.outputShape pattern kind selected).terminal = (F.outputShape pattern kind reordered).terminal := by
  have ordered : F.orderedSelection selected = F.orderedSelection reordered := by
    unfold Form.orderedSelection
    congr 1
    funext id
    apply Bool.eq_iff_iff.mpr
    simpa only [List.contains_iff_mem] using same id
  unfold Form.outputShape
  rw [ordered, F.terminalVotes_independent selected reordered same]

theorem strategy_virtual_is_branch (canBranch terminal : Bool) :
    strategyFromVotes true canBranch terminal = false := rfl

private theorem Slot.ancestors_ordered {slot a b : Slot}
    (reachesA : slot.isWithin a = true) (reachesB : slot.isWithin b = true) (order : a.depth ≤ b.depth) :
    b.isWithin a = true := by
  induction slot with
  | root =>
    have first : a = .root := beq_iff_eq.mp reachesA
    have second : b = .root := beq_iff_eq.mp reachesB
    simp [first, second, Slot.isWithin]
  | prop owner key ih | item owner key ih | vacant owner key ih =>
    have depth := Slot.within_depth reachesB
    have sameDepth (equal : a.depth = b.depth) : b.isWithin a = true := by
      rw [Slot.same_depth_owner reachesA reachesB equal]
      exact Slot.within_self _
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at reachesA reachesB
    rcases reachesA with atA | aboveA
    · apply sameDepth
      rw [atA] at order ⊢
      omega
    · rcases reachesB with atB | aboveB
      · rw [atB]
        simp [Slot.isWithin, aboveA]
      · exact ih aboveA aboveB

theorem Form.ancestor_is_branch (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) (fuel : Nat) (base : Slot) (pattern : Pattern) (owners : List Lifetime)
    (p : Place) (present : p ∈ F.expandWithin s overlay select fuel base pattern owners)
    (ancestor : Slot) (inRange : ancestor.isWithin base = true)
    (above : p.slot.isWithin ancestor = true) (strict : p.slot ≠ ancestor) :
    ∃ host ∈ F.expandWithin s overlay select fuel base pattern owners,
      host.slot = ancestor ∧ host.output.terminal = false := by
  induction fuel generalizing base pattern owners with
  | zero => simp [Form.expandWithin] at present
  | succ fuel ih =>
    unfold Form.expandWithin at present ⊢
    split at present
    · contradiction
    · rename_i fits
      rw [ite_eq_right fits]
      split at present
      · contradiction
      · rename_i host choice
        have located := (F.selected_at _ _ _ _ _ choice).1
        rcases List.mem_cons.mp present with same | deeper
        · subst p
          have h : host.slot.isWithin base = true := located ▸ Slot.within_self _
          have distance := Slot.within_depth above
          have length := Slot.within_depth inRange
          have equal : ancestor.depth = base.depth := by rw [located] at distance; omega
          exact (strict (located.trans (Slot.same_depth_owner above h equal).symm)).elim
        · obtain ⟨branch, edge, below⟩ := List.mem_flatMap.mp deeper
          have parent := F.childPlaces_owner s overlay host branch edge
          have rise := Slot.child_depth parent
          have up := F.expandWithin_below s overlay select fuel branch.1
            (pattern ++ [branch.2]) host.lineage p below
          by_cases top : ancestor = base
          · refine ⟨host, List.mem_cons_self, located.trans top.symm, ?_⟩
            cases h : host.output.terminal
            · rfl
            · simp [Form.childPlaces, h] at edge
          · rw [located] at rise
            have height : branch.1.depth ≤ ancestor.depth := by
              have distance := Slot.within_depth inRange
              have different : ancestor.depth ≠ base.depth := fun eq =>
                top (Slot.same_depth_owner (Slot.within_self ancestor) inRange eq)
              omega
            have onBranch := Slot.ancestors_ordered up above height
            obtain ⟨found, there, correct⟩ :=
              ih branch.1 (pattern ++ [branch.2]) host.lineage below onBranch
            exact ⟨found, List.mem_cons_of_mem _ (List.mem_flatMap.mpr ⟨branch, edge, there⟩), correct⟩

/-- A terminal host in a settled layout owns data but has no descendant field. -/
theorem terminal_has_no_descendants (F : Form) (s : State) (settled : s.Settled F)
    (p q : Place) (host : p ∈ s.live) (terminal : p.output.terminal = true)
    (descendant : q.slot.isWithin p.slot = true) (strict : q.slot ≠ p.slot) :
    q ∉ s.live := by
  intro child
  have present : q ∈ F.project s := settled.layout.symm ▸ child
  have underRoot (slot : Slot) : slot.isWithin .root = true := by
    induction slot <;> simp_all [Slot.isWithin]
  obtain ⟨branch, listed, address, open_⟩ :=
    F.ancestor_is_branch s {} (F.select s) (F.depth + 1) .root [] [] q present p.slot
      (underRoot _) descendant strict
  have unique := F.project_unique (s.startWork false) settled.valid
    (by simp [Work.SourcesBounded, State.startWork])
  change ((F.project s).map Place.slot).Nodup at unique
  have found := findPlace_of_mem unique listed
  rw [address, findPlace_of_mem unique (settled.layout.symm ▸ host)] at found
  rw [Option.some.inj found] at terminal
  rw [terminal] at open_
  contradiction

theorem terminal_has_no_child_rules (F : Form) (s : State) (settled : s.Settled F)
    (p : Place) (host : p ∈ s.live) (terminal : p.output.terminal = true)
    (member : AttachedRule) (descendant : member.place.slot.isWithin p.slot = true)
    (strict : member.place.slot ≠ p.slot) : member ∉ F.attachedRules s.live :=
  fun fires => terminal_has_no_descendants F s settled p member.place host terminal descendant strict
    (F.attached_place s.live member fires)

theorem terminal_blocks_descendant_gates (F : Form) (s : State) (settled : s.Settled F)
    (p : Place) (host : p ∈ s.live) (terminal : p.output.terminal = true)
    (e : Equation) (below : e.key.slot.isWithin p.slot = true) (strict : e.key.slot ≠ p.slot) :
    e.gateAdmitted s.live = false := by
  have unique : (s.live.map Place.slot).Nodup := by
    rw [← settled.layout]
    exact F.project_unique (s.startWork false) settled.valid
      (by simp [Work.SourcesBounded, State.startWork])
  have noParent (owner : Slot) (within : owner.isWithin p.slot = true)
      (q : Place) (listed : q ∈ s.live) (equal : q.slot = owner) : (!q.output.terminal) = false := by
    by_cases same : owner = p.slot
    · have atQ := findPlace_of_mem unique listed
      rw [equal, same, findPlace_of_mem unique host] at atQ
      rw [← Option.some.inj atQ, terminal]
      rfl
    · exact (terminal_has_no_descendants F s settled p q host terminal
        (equal.symm ▸ within) (fun bad => same (equal.symm.trans bad)) listed).elim
  apply Bool.eq_false_iff.mpr
  intro runs
  cases key : e.key.slot with
  | root =>
    rw [key] at below strict
    exact strict (beq_iff_eq.mp below).symm
  | prop owner name | item owner name | vacant owner name =>
    rw [key] at below strict
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at below
    have parent := below.resolve_left (fun same => strict same.symm)
    unfold Equation.gateAdmitted at runs
    rw [key] at runs
    obtain ⟨q, listed, eligible⟩ := List.any_eq_true.mp runs
    have facts := Bool.and_eq_true_iff.mp eligible
    have pair := Bool.and_eq_true_iff.mp facts.1
    rw [noParent owner parent q listed (beq_iff_eq.mp pair.1)] at pair
    exact Bool.false_ne_true pair.2

theorem Work.opened_seed_protected (w : Work) (places : List Place) (p : Place)
    (opened : w.openingSeeds.contains p.slot = true)
    (held : w.pauseCells.lookup p.slot = some (w.source places p.slot))
    (place : places.find? (·.slot == p.slot) = some p)
    (accepted : w.state.acceptsSource p w.overlay = true) :
    w.protects places p.slot = true := by
  simp [Work.protects, Work.keepsInitial, held, place, accepted, List.contains_iff_mem.mp opened]

private theorem Option.or_members (kinds : List Kind) (a b : Reading)
    (first : a.all (·.isMember kinds) = true) (second : b.all (·.isMember kinds) = true) :
    (a.or b).all (·.isMember kinds) = true := by
  cases a
  · exact second
  · exact first

private theorem all_true (value : Option α) : value.all (fun _ => true) = true := by
  cases value <;> rfl

theorem convert_members (kinds : List Kind) (source : Data) :
    (convert kinds source).all (·.isMember kinds) = true := by
  unfold convert
  split
  · assumption
  · split
    · rename_i text
      cases source <;> simp [Data.isMember, List.contains_iff_mem.mp text]
    · dsimp only
      apply Option.or_members kinds
      · split
        · rfl
        · rename_i numeric
          have member : (kinds.contains .number || kinds.contains .integer) = true := by
            cases h : kinds.contains .number <;> cases z : kinds.contains .integer <;>
              simp_all
          cases source <;> simp only [Option.all_map, Data.isMember, member] <;> try rfl
          case str name =>
            exact all_true _
      · split
        · rfl
        · rename_i boolean
          have member : kinds.contains .boolean = true := by
            cases h : kinds.contains .boolean <;> simp_all
          split <;> simp [Data.isMember, List.contains_iff_mem.mp member]

/-- Copying an accepted local reading back under the same kinds cannot convert it again. -/
theorem convert_restores_reading (kinds : List Kind) (source read : Data)
    (readable : convert kinds source = some read) : convert kinds read = some read := by
  have member := convert_members kinds source
  rw [readable] at member
  exact ite_eq_left member

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.Form.terminal_strategy_independent' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.terminal_strategy_independent
/-- info: 'AutomatonModel.Engine.terminal_has_no_descendants' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.terminal_has_no_descendants
/-- info: 'AutomatonModel.Engine.terminal_has_no_child_rules' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.terminal_has_no_child_rules


/-- info: 'AutomatonModel.Engine.terminal_blocks_descendant_gates' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.terminal_blocks_descendant_gates

/-- info: 'AutomatonModel.Engine.Work.opened_seed_protected' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Work.opened_seed_protected


/-- info: 'AutomatonModel.Engine.convert_restores_reading' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.convert_restores_reading
