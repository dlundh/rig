# rig in ten minutes

The short way in. [README.md](../README.md) is the full reference, [AGENTS.md](../AGENTS.md)
is what an agent reads, and [DESIGN.md](../DESIGN.md) says why. You need none of them to start.

## What rig is

A **work** is one piece of change: a ticket, usually, that touches one or more repos. rig gives
each work a folder with a worktree per repo, all on one branch, and keeps what is worth keeping
about it (which repos, why, what was decided) in a **data root**: a private git repo your team
shares. Three places, and only one is precious:

| | What it holds | Lose it? |
|---|---|---|
| the tool (`~/rig`) | rig itself | reinstall |
| the data root (`rig-data`) | the catalogue of repos, the org docs, every work's record | this is the one that matters |
| the work root (`~/w`) | worktrees and mirrors | nothing lost: `rig restore` rebuilds it |

**Every command that changes a work commits the data root and pushes it.** On a shared data
root, your teammates see each `rig save` and `rig note` as it happens, so never stage files in
the data root by hand while rig may run: they ride along in its next commit.

## Once per machine

Install (needs Node 18.17+, git 2.38+, and `gh` signed in):

```bash
curl -fsSL https://raw.githubusercontent.com/hugoforte/rig/main/install.sh | sh
```

Join your team's data root, which brings the orgs, trackers and catalogue with it:

```bash
rig init --data-repo your-org/rig-data --email you@work.example
rig doctor
```

`rig doctor` is read-only, and is the command to run whenever something seems off. If your org
tracks in Jira through twg, sign twg in before your first `rig new --key`.

## One work, start to finish

```bash
rig new search-filters --title "Add filters to search" --key PROJ-42   # or --ticket, or --no-ticket
cd ~/w/search-filters
rig attach api            # once per repo the work touches
rig attach web
```

Then:

1. **Write the Direction** in the work's context doc (`rig status` says where it is): what you
   will build and why. When it is agreed, record the design gate:
   `rig save --designed --no-adversarial` (or `--adversarial` to get a second review of the PRs).
2. **Build** in each worktree as usual. `rig check --run` runs each repo's catalogue checks.
   `rig note "..." --why "..." --evidence <sha|PR|file:line>` keeps a decision worth keeping.
3. **Open the PRs**: write the context doc's `## Pull request` section (Summary, Evidence,
   Merge Danger), then `rig pr`, one per repo.
4. **Once merged**: `rig save --outcome "what changed for someone, and why it is good"`,
   then `rig close`, which removes the worktrees, keeps the record and tells the ticket.

Lost? **`rig next`** reads where the work stands and says what is available now. It never
changes anything.

## The commands you will use

| Command | What it does | Writes? |
|---|---|---|
| `rig next` | what you can do now, from live state | no |
| `rig status` | branches, PRs, checks, phase | no |
| `rig list` | every work, oldest touched first | no |
| `rig doctor` | is this machine and data root healthy | no |
| `rig new <id>` | start a work | commits |
| `rig attach <repo>` | add a repo's worktree to the work | commits |
| `rig save [-m text]` | commit edits you made to the context doc | commits |
| `rig note "..."` | log a decision, with its evidence | commits |
| `rig pr` | open one PR per repo from the record | GitHub |
| `rig close` | tear down a landed work and tell the ticket | GitHub, tracker |
| `rig restore <id>` | rebuild a work's folder on another machine | no |

`rig <command> --help` prints a command's usage and runs nothing. `rig help --all` lists every
command.

## With an agent

rig is built to be driven by an AI coding agent. Link each folder under `skills/` into your
agent host's skills folder (`~/.claude/skills` for Claude Code), and start the agent inside a
work's folder: rig writes an `AGENTS.md` there that tells it the rest. The agent stops and asks
you at five points: whether there is a ticket, which repos, whether the design is agreed, and at
the end, what the work taught and whether the user docs need an edit.

## Where next

- More than one data root, tickets, stages and attempts: [README.md](../README.md#reference).
- Every rule an agent follows: [AGENTS.md](../AGENTS.md).
- Why it is built this way: [DESIGN.md](../DESIGN.md) and [docs/adr](adr/).
