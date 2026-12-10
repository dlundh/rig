// What an org opts into hearing between a work's open and its close (DESIGN.md decision 248):
// the design gate as a moment it may map a state to (`transitions.designed`), and the events it
// may list for a comment (`comments`: designed, stageLanded). An org that asks for neither hears
// nothing new. acme tracks in the in-memory Jira, whose workflow is bin/jira.mjs's FAKE_WORKFLOW:
// To Do > In Progress > In Review > Done.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { readJson, strip } from './harness.mjs'
import { billingInstall } from './billing-install.mjs'

const m = billingInstall('rig-notices-')
const { dataRoot, rig, github, setGithub, cutStage, cleanup } = m
after(cleanup)

const JIRA = { kind: 'jira', project: 'PROJ', type: 'Story' }
const setTracker = tracker => {
  const file = path.join(dataRoot, 'rig.json')
  fs.writeFileSync(file, JSON.stringify({ ...readJson(file), tracker: { acme: tracker } }, null, 2))
}
const twg = () => readJson(m.twgStateFile)
const editTwg = edit => { const state = twg(); edit(state); fs.writeFileSync(m.twgStateFile, JSON.stringify(state)) }
const seed = key => editTwg(s => { s.issues[key] = { title: `${key} title`, body: 'b', comments: [] } })
const status = key => twg().issues[key].status ?? 'To Do'
const comments = key => twg().issues[key].comments
const designed = id => rig(['save', '--work', id, '--designed', '--no-adversarial'])

test('an org that asks for nothing hears nothing at the design gate', () => {
  setTracker(JIRA)
  seed('PROJ-1')
  assert.equal(rig(['new', 'quiet', '--key', 'PROJ-1', '--type', 'feat']).code, 0)
  const before = comments('PROJ-1').length
  const r = designed('quiet')
  assert.equal(r.code, 0, r.out)
  assert.equal(comments('PROJ-1').length, before)
  assert.equal(status('PROJ-1'), 'To Do')
})

test('the design gate moves the ticket where the org maps designed, and comments where it lists it', () => {
  setTracker({ ...JIRA, transitions: { designed: 'In Progress' }, comments: ['designed'] })
  seed('PROJ-2')
  assert.equal(rig(['new', 'agreed', '--title', 'Agreed work', '--key', 'PROJ-2', '--type', 'feat']).code, 0)
  const r = designed('agreed')
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /moved PROJ-2: To Do -> In Progress/)
  assert.match(r.out, /told PROJ-2: rig: the design of "Agreed work" is agreed, without an adversarial review/)
  assert.equal(status('PROJ-2'), 'In Progress')
  assert.match(comments('PROJ-2').at(-1), /^rig: the design of "Agreed work" is agreed, without an adversarial review of its pull requests\.$/)
})

test('a work that declined a ticket tells none', () => {
  setTracker({ ...JIRA, comments: ['designed'] })
  assert.equal(rig(['new', 'untold', '--title', 'Untold', '--no-ticket', '--type', 'feat']).code, 0)
  const r = designed('untold')
  assert.equal(r.code, 0, r.out)
  assert.doesNotMatch(r.out, /told /)
})

test('a stage landing tells the work\'s ticket and the stage\'s own, a line per stage with its PR', () => {
  setTracker({ ...JIRA, comments: ['stageLanded'] })
  seed('PROJ-3')
  seed('PROJ-4')
  assert.equal(rig(['new', 'staged', '--title', 'Staged work', '--key', 'PROJ-3', '--type', 'feat']).code, 0)
  assert.equal(rig(['attach', 'billing', '--work', 'staged']).code, 0)
  const branch = 'feat/staged-one'
  assert.equal(rig(['stage', branch, '--delivers', 'the first slice', '--key', 'PROJ-4', '--work', 'staged']).code, 0)
  cutStage({ work: 'staged', repo: 'billing', branch, from: m.record('staged').branch, back: m.record('staged').branch, message: 'staged: one' })
  const state = github()
  state.repos['acme/billing'].prs.push({ branch, number: 301, state: 'OPEN', url: 'https://github.com/acme/billing/pull/301', base: m.record('staged').branch, openedAt: '2026-10-05T00:00:00Z', mergedAt: null, commits: [] })
  setGithub(state)

  const r = rig(['stage', '--land', '--work', 'staged'])
  assert.equal(r.code, 0, r.out)
  const body = `rig: a stage of "Staged work" landed in ${m.record('staged').branch}.\n\n- ${branch}: the first slice (https://github.com/acme/billing/pull/301)`
  assert.equal(comments('PROJ-3').at(-1), body)
  assert.equal(comments('PROJ-4').at(-1), body)
  assert.match(strip(r.out), /told PROJ-3: rig: a stage of "Staged work" landed/)
})

test('doctor says what the org asks to hear, and a list with an event rig does not know warns', () => {
  setTracker({ ...JIRA, comments: ['designed', 'stageLanded'] })
  assert.match(strip(rig(['doctor']).out), /acme: comments at designed, stageLanded/)
  setTracker({ ...JIRA, comments: ['merged'] })
  assert.match(strip(rig(['doctor']).out), /acme: tracker for acme has "merged" in comments in rig\.json, which is not an event rig tells a ticket of: designed, stageLanded/)
  setTracker(JIRA)
})
