# 0008: The design gate and landed stages reach the ticket, where the org asks

## Status

Accepted for this fork, 2026-12-10. Extends [ADR 0007](0007-opt-in-ticket-transitions.md), whose
moments were `started`, `prOpened` and `landed`, and keeps its opt-in, forward-only rules.

## Context

Between `rig new` and `rig close` a ticket hears nothing from rig. On a team where the ticket is
what a lead, a tester or a client reads, the two events they ask after most go unsaid: the design
was agreed, so building has begun in earnest; and a slice landed in the work branch, so part of it
can be looked at. People were left to move the ticket and write the comment by hand, or an agent
was told each org's habits in work notes.

## Decision

**The design gate is a moment.** `rig save --designed` is now `designed` in ADR 0007's order,
`started`, `designed`, `prOpened`, `landed`, and an org may map it like any other:
`"transitions": { "designed": "In Progress", "prOpened": "In Review" }`. Every rule of ADR 0007
holds unchanged: forward only, a ticket another open work carries is not moved, a failed move is
a warning, and a map with a problem moves nothing and is said by `rig doctor`.

**An org may list the events it wants a comment at.** `tracker.<org>.comments` is a list of
`designed` and `stageLanded`:

```json
"tracker": { "acme": { "kind": "jira", "project": "PROJ",
  "transitions": { "designed": "In Progress" }, "comments": ["designed", "stageLanded"] } }
```

- `designed`: one line on each of the work's tickets, saying the design is agreed, by the agent
  where it was, and whether the PRs get an adversarial review. Made after the move, if any.
- `stageLanded`: after `rig stage --land` has landed every repo it set out to, one comment on the
  work's tickets and on each landed stage's own, a line per stage with what it delivers and its
  pull requests. A landing that dies part way tells nobody, as it says what landed itself.

The comments carry no link to the context doc and no prose from it, so no visibility rule is
needed: they say only what rig itself recorded. A ticket another open work carries is told all
the same, since this is news of this work and not a claim on the ticket.

**Opt-in, as ADR 0007.** An org that lists nothing and maps no `designed` hears exactly what it
heard before. A list with an event rig does not know, or on a tracker that takes no comments, is
a `rig doctor` warning, and nothing is written until it is fixed.

## Consequences

- An org whose workflow has a state for "design agreed" (Ready for Dev, Selected) gets it set at
  the gate, and the rest keep moving at `started`.
- A `rig save --designed` run again after a rethink moves nothing back, and comments again, which
  is the news it is.
- Comments go through the same tracker port as every other write-back, twg or the REST API, so
  nothing here is twg's alone.

## Rejected

- **A comment at every stage event** (declared, cut, dropped). Those are rig's bookkeeping, not a
  reader's news, and a ticket that hears all of them is one nobody reads.
- **Posting the Direction section at the design gate.** It is written for the repos' readers, and
  a tracker's readers may be wider; the link rules of `rig close` would have to come too.
