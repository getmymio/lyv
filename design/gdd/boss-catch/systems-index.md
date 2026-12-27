# Boss, Catch! · Systems and release checks

[Player rules](gdd.md) · [Pillars](pillars.md) · [Tuning](balance.md) · [Implementation plan](../../../docs/superpowers/plans/2026-12-27-boss-catch.md)

T1 Must-Ship protects the fight. T2 Launch Target completes the audience experience. Both are in the proposed launch scope. T3 Post-Launch stays outside the build plan. Dependencies are directional. The room owns every gameplay state change. The stage consumes projections only.

| ID | System and priority | Depends on | Pillars | Intended feeling | Input → output |
|---|---|---|---|---|---|
| SYS-001 | Counter resolution · T1 | None | P1, P2 | Challenge | Locked shot → impact, block and reason |
| SYS-002 | Clock and ledger · T1 | 001 | P1, P3 | Agency | Orders and elapsed ms → departures, settlements and result |
| SYS-003 | Giant commitments · T1 | 001 | P1, P2 | Anticipation | Host orders and clock → guard, return and warning |
| SYS-004 | Consent and safety · T1 | 002 | P1, P3 | Fellowship | Seat offers and landings → paired slots, nets and eliminations |
| SYS-005 | Lyv integration · T1 | 002, 003, 004 | P2, P3 | Trust | Authorized input → room updates, stage data and private receipts |
| SYS-006 | Dual stage · T1 | 005 | P1, P2, P3 | Sensation | Same public scene and elapsed time → two aligned compositions |
| SYS-007 | Rewards and show cues · T2 | 005, 006 | P2, P3 | Expression | Outcome history → bot cues, help, sound and final awards |
| SYS-008 | Extra circus tricks · T3 | 007 | P1, P2 | Discovery | Isolated opt-in variants → one new visible interaction per experiment |

### SYS-001 · One function decides the gag

Build the full table as data and keep the numerical reduction independent of motion.

- **AC-001-1 · automated.** Enumerate four bodies × two launchers × six effective states. All 48 base outcomes match section 5D, including the three catch returns.
- **AC-001-2 · automated.** A block with a ticket and loader remains zero. Sweep applies before the ticket. A pair never exceeds 2.5/N and never creates a second settlement.
- **AC-001-3 · automated.** Change a catch return one millisecond after release. Old result and rope cue remain identical. Only a future release can change.

### SYS-002 · No borrowed crowd damage

Hold numbered seats independently of connected player objects. Use one chronological simulation throughout load-in, running play, final and result.

- **AC-002-1 · automated.** For every N from 1 to 99, one clean roster totals 1 before clipping. The 1→99 and 99→1 traces never recalculate existing damage. No extra slot on leave and return.
- **AC-002-2 · automated.** With no renewals, four launches then park. A mid-flight renewal preserves four future departures. A 180-second jump and fine ticks yield identical ledgers, awards and winner for the same message times.
- **AC-002-3 · automated.** Ring the last bell at deadline in a synthetic settlement and win. Test a simultaneous wipe, an empty interval, a launch redirected from a closed bell, all three floor tickets and the two expiry paths.

### SYS-003 · Give the giant a tell

Two independent standing channels, a fatigue clock attached to the defended zone and one announced sweep. No decisions in animation callbacks.

- **AC-003-1 · automated.** Check 1 ms before and exactly at windup, hold, fatigue and rest boundaries. Same-zone guard changes cannot reset fatigue. A broken bell clears its associated threats.
- **AC-003-2 · automated.** At receipt +14999 ms a sweep is still warning. At +15000 it affects cannons only. At +25000 it ends. At +30000 another is legal if sufficient match time remains.
- **AC-003-3 · rehearsal.** Delay picture and chat by five seconds each. An observer taking three seconds to choose a sling can change an affected, still-unlaunched order before danger. Repeat with a late order and verify the next eligible flight gets it.

### SYS-004 · Protect the volunteer

Two reserved identities create one joint release. Preserve separate input, credit, survival and renewal ledgers.

- **AC-004-1 · automated.** Reject self-fire, expired consent, two loaders for one offer and a second reservation by either partner. Cancellation or departure releases future ordinary slots without minting a shot.
- **AC-004-2 · automated.** Block a pair in the finale. Both survive, both pay exactly once and net count is unchanged. A positive pair splits only actually applied progress. Check a solo spring saves itself once.
- **AC-004-3 · automated.** Shots at 149999 and 150000 ms give different outcomes for an unprotected block. A reconnect during flight and a later credential request cannot undo an elimination.

### SYS-005 · Bind the right identity

Keep live broadcaster input separate from the protected practice control. Never use a display name as authority.

- **AC-005-1 · automated.** A verified broadcaster can command the giant with a full roster. Deny a moderator, same-name viewer, shared-source message, stale round, replay and paused input. Boss verbs cannot allocate a seat or trigger access.
- **AC-005-2 · automated.** Reject a practice action against live, closed or mismatched rounds. Require a current round even in practice. A valid rehearsal action resolves with the same timing and cost as live.
- **AC-005-3 · automated.** Rejoin with a different internal room key. Keep public number and contribution. No raw author ID, credential, private choice or private panel URL in either public scene or bot text.

### SYS-006 · Keep the stunt legible

Keep one anchor per seat across projection changes. Resolve overlaps without changing score. See [composition study](arena-board.html).

- **AC-006-1 · automated.** Render six captures per state, 1/20/99 seats × landscape/portrait. Every identity has one on-screen marker. No target or bottom command is cropped. Same locked events and bell values in both.
- **AC-006-2 · automated.** Seek during a hook, restore after a pause and repeat with the fallback. No duplicate flight, sound or settlement. Repeated mount and destroy leave no active animation or audio handles.
- **AC-006-3 · rehearsal.** Pass P3 on muted output. Profile both layouts together for a full 99-seat run and report p95 frame time, stalls and hardware against section 15.

### SYS-007 · Make attribution survive the crowd

One short bot announcement per important event under the room rate limit. Distinguish assist, rescue, reversal and decisive impact.

- **AC-007-1 · automated.** Applied credit sums to bell progress within 1e-9. Clip overkill before splitting it. Self-saves earn no rescue award. Equal scores break deterministically.
- **AC-007-2 · automated.** Bot disabled emits no messages. Repeated snapshots never duplicate a cue. Example commands parse for the named role. An observer or read-only panel cannot issue a command.
- **AC-007-3 · rehearsal.** Verify independent music and effects levels, correct labels for quiet and crowded finishes, reduced motion and the three comprehension trials in [pillars](pillars.md).

### SYS-008 · Optional experiments only

Try a goose that consumes one catch, magnetic boots or a reversed barrel in separate practice variants. No dependency from the base rules.

- **AC-008-1 · automated, deferred.** All variants disabled reproduce the standard replay exactly.
- **AC-008-2 · automated, deferred.** A trick can consume at most one trigger and never chain a new scoring event or bypass consent.
- **AC-008-3 · rehearsal, deferred.** Retain a variant only if four of five observers explain its outcome muted and one solo player can trigger it.
