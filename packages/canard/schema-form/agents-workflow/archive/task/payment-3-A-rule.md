# The array rule the owner decided on 12-12 ("the length of an array is the array's"), with the values it must give

The decision is the row "The length of an array is the array's" of $REPO/.seiri/tasks/step-engine-rebuild/decisions.md. This file states it as rules and lists the scenes whose values were derived from it; every "today" value was run on today's engine (probes payment-3-R1.probe-three.mts, -below.mts, -tuple.mts, payment-3-P1.probe-check.mts, -lenonly.mts, -express.mts in the same folder; run from PKG with `node --import tsx <probe>`).

S. State. A position exists iff its index is below the array's own length. The length is part of the array's own value; it changes exactly when the array's own source is installed: by a load, a caller's write, a rule's write (a default fill, a derived result, an injection), a verb, a reset and the array's departure. No kept value of any field creates, holds or restores a position: there is no position memory beside the own length.

T. Departure of an array that takes a departure value: its own setting (a replacement, or a clear), or the portion a leaving ancestor's setting gives it. The array's new own value is computed once:
 T1. the new length is the replacement's length; a clear gives length 0; a replacement that is not an array becomes the array's own (rejected) source with no positions.
 T2. an index below both the old and the new length is the SAME member in the sense of membership (its kept values and the question of its reset original; the public node and its lifetime follow the existing rules of departure and node-type change, unchanged). Inside it the object rule holds unchanged: a departing field that has a departure setting of its own follows it; a departing field without one takes the replacement's portion at its path (no portion: cleared); a field that was already inactive is not reached (its kept value stays; a value the replacement names for it is dropped).
 T3. an index below the new length with no old member is a NEW member, and it follows the object rule exactly as a continuing member does (decided by the owner, 12-12 13:58, replacing "installed whole"): it is treated as a member that was there, empty, in the state committed before the departure. A field of it that would have been active in that state departs with the array and is treated exactly as a departing field of a continuing member (T2): its own departure setting first, otherwise the replacement's portion; a field that would have been inactive in that state is not reached and its portion is dropped (it does not wait for the field). Undeclared keys the replacement names are plain data and are installed. A new member has no reset original.
     The state that judges is the one committed BEFORE the departure, as for an object: a field whose condition reads the array's own gate was active then and receives; a field whose condition reads a sibling the replacement itself supplies reads that sibling as absent; a condition that changes while the array is closed changes nothing that was installed or dropped.
 T4. an index at or beyond the new length ends with everything below it: kept values of inactive fields and values a field's own departure setting would have kept alike.
An array that leaves with no departure value, or with its own explicit keep (`unsetOnInactive: false`), keeps its own value, length included; fields below it still follow their own settings. The departure value is the array's own setting, else the portion the nearest leaving ancestor's setting gives it (an outer replacement [{sub:['R']}] over sub ['a','b'] gives sub ['R'], as today).

R. Reset (decided by the owner, 12-12: the same standard as an object). A member that continues through a replacement keeps its reset original: a reset of that member loads the original it had before the departure, under the load rules. A new member has no load original: its reset gives the empty place, as today. A reset of the array loads the array's original, membership included, as today.

Tuples (`prefixItems`) need no rule of their own and nothing of them changes beyond S and T: a declared position is a declared place, so a default fills it whenever its field appears empty, as the unreplaced reference computes it today (a load of [], a write of [] and a return from replacement [] all give ['D'] where position 0 has default 'D'); that fill is a rule's write and sets the length.

Values (rows are objects {x, y} unless said; x inactive by its own control before the array leaves; "then" = after x is active again):

| # | scene | today's engine | the rule |
|---|---|---|---|
| 1 | replacement [], x holds 'A' | [{}] then [{x:'A'}] | absent, then absent; kept while closed: /v = [] only |
| 2 | replacement [{y:'R'}] over one row | [{y:'R'}] then [{x:'A',y:'R'}] | the same |
| 3 | replacement [{x:'B'}] over one row | [{}] then [{x:'A'}] | the same |
| 4 | strings, the item itself inactive holding 'A', replacement ['B'] | [null] then ['A'] | the same |
| 5 | strings, the item itself inactive holding 'A', replacement [] | [null] then ['A'] | absent, then absent |
| 6 | replacement [{y:'R'}] over two rows | [{y:'R'},{}] then [{x:'A',y:'R'},{x:'A2'}] | [{y:'R'}] then [{x:'A',y:'R'}] |
| 7 | replacement [{y:'R'},{y:'R2'}] over one row | product [{y:'R'},{}], reference [{y:'R'},{y:'R2'}] | [{y:'R'},{y:'R2'}] then [{x:'A',y:'R'},{y:'R2'}] |
| 8 | empty list, x inactive before the departure, replacement [{x:'E'}] / [{y:'R'}] / [{x:'E',y:'Q'}] | product [{}] in all; reference [{}] / [{y:'R'}] / [{y:'Q'}], then [{x:'E'}] / [{y:'R'}] / [{x:'E',y:'Q'}] | [{}] / [{y:'R'}] / [{y:'Q'}], and the same after x returns (x stays empty) |
| 9 | own setting inside the length: tuple position 1 keeps, ['replace','ignored','new'] over ['first','keep']; items template keeps; y keeps with [{x:'R'}]; y keeps with [{y:'R'}] | ['replace','keep','new']; ['first','keep','new']; [{x:'R',y:'Y'}]; [{y:'Y'}] | the same four |
| 10 | own setting beyond the length: y keeps, replacement []; y has inactiveValue 'own', replacement []; strings keep, ['r'] over ['a','b','c'] | [{y:'Y'}]; [{y:'own'}]; ['a','b','c'] | absent; absent; ['a'] |
| 11 | the array clears itself (unsetOnInactive: true): with x holding 'A'; with y keeping, two rows | [{}]; [{y:'Y'},{y:'Y2'}] | absent; absent |
| 12 | no setting on the array, z clears itself, two rows {y, z} | [{y:'Y'},{y:'Y2'}] | the same |
| 13 | y keeps, two rows: replacement [{},{}]; [{}]; [{},{},{}] | [{y:'Y'},{y:'Y2'}]; [{y:'Y'},{y:'Y2'}]; [{y:'Y'},{y:'Y2'},{}] | [{y:'Y'},{y:'Y2'}]; [{y:'Y'}]; [{y:'Y'},{y:'Y2'},{}] |
| 14 | every object scene of probe-three and probe-object | as printed | the same (objects do not change) |
| 15 | reset of member 0 after replacement [{y:'R'}] over [{x:'A',y:'Y'}] (x inactive), then x returns | [{}] then [{}] | [{y:'Y'}] then [{x:'A',y:'Y'}] |
| 16 | strings: ['orig'] edited to 'edit', replacement ['R'], return, reset of member 0; and the same on a member the replacement newly supplied ([] with replacement ['R']) | [null]; [null] | ['orig']; [null] |
| 17 | strings, a new item whose own gate is off before the departure, replacement ['N'] into [] | [null] then ['N'] | [null] then [null] |
| 18 | empty list, a field whose condition is the array's own gate (x active iff /open), replacement [{x:'X',y:'R'}] | product [{}], reference [{x:'X',y:'R'}] | [{x:'X',y:'R'}] (x was active before the departure) |
| 19 | as row 8 with [{x:'B',y:'R'}], and x's gate is turned on while the array is closed, then the array returns | product [{}], reference [{x:'B',y:'R'}] | [{y:'R'}] (x active and empty: its portion was dropped at the departure) |
| 20 | an object, for comparison: box {y:'Y'} with x inactive and never valued, replacement {x:'E',y:'Q'}, return, then x on | {y:'Q'} then {y:'Q'} | the same (this is the standard rows 8, 17 and 19 follow) |
| 21 | empty list, a new member whose active field x has its own `inactiveValue: 'OWN'`, replacement [{x:'R'}]; and the object for comparison: an empty box whose active x has `inactiveValue: 'OWN'`, replacement {x:'R'} | object {x:'OWN'} (run by the definition's worker) | [{x:'OWN'}], the same as the object: the own setting comes first in a new member too |

The kept list while the array is inactive follows LISTING of the definition (one entry per outermost inactive address, the whole kept value); under S an array's whole value has exactly its own length.
