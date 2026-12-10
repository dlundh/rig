// A ticket that changed after the work read it (DESIGN.md decision 250): rig keeps the ticket as it
// read at `rig new --key`, and the design gate and `rig pr` stop with what changed until the
// change is accepted. One installation, the tests in order, on one work.
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { readJson, strip } from './harness.mjs'
import { billingInstall } from './billing-install.mjs'

const m = billingInstall('rig-drift-')
const { dataRoot, rig, cleanup } = m
after(cleanup)

const editTwg = edit => { const s = readJson(m.twgStateFile); edit(s); fs.writeFileSync(m.twgStateFile, JSON.stringify(s)) }
const snapshot = path.join(dataRoot, 'work', 'drift', 'tickets', 'PROJ-1.md')
const designed = () => rig(['save', '--work', 'drift', '--designed', '--no-adversarial'])

before(() => {
  const file = path.join(dataRoot, 'rig.json')
  fs.writeFileSync(file, JSON.stringify({ ...readJson(file), tracker: { acme: { kind: 'jira', project: 'PROJ', type: 'Story' } } }, null, 2))
  editTwg(s => { s.issues['PROJ-1'] = { title: 'Edit carts', body: 'AC1: edit a quantity.', comments: [] } })
  const r = rig(['new', 'drift', '--key', 'PROJ-1', '--type', 'feat'])
  assert.equal(r.code, 0, r.out)
  assert.equal(rig(['attach', 'billing', '--work', 'drift']).code, 0)
})

test('rig new --key keeps the ticket as it read, and --check finds it unchanged', () => {
  assert.equal(fs.readFileSync(snapshot, 'utf8'), '# PROJ-1: Edit carts\n\nAC1: edit a quantity.\n')
  const r = rig(['ticket', '--check', '--work', 'drift'])
  assert.equal(r.code, 0, r.out)
  assert.match(strip(r.out), /PROJ-1: unchanged since it was recorded/)
})

test('a ticket changed since then stops the design gate with what changed, and records no gate', () => {
  editTwg(s => { s.issues['PROJ-1'].body = 'AC1: edit a quantity.\nAC2: keep the cart time.' })
  const r = designed()
  assert.equal(r.code, 1, r.out)
  const out = strip(r.out)
  assert.match(out, /PROJ-1 changed since it was recorded, so the design gate waits:/)
  assert.match(out, /--- PROJ-1 as recorded\n\+\+\+ PROJ-1 now\n@@[^\n]*\n(?: [^\n]*\n)+\+AC2: keep the cart time\./)
  assert.match(out, /then `rig ticket --accept` and run this again/)
  assert.equal(m.record('drift').designedAt, undefined)
  const check = rig(['ticket', '--check', '--work', 'drift'])
  assert.equal(check.code, 1)
  assert.match(strip(check.out), /\+AC2: keep the cart time\./)
})

test('rig ticket --accept records the change, and the gate goes through', () => {
  const r = rig(['ticket', '--accept', '--work', 'drift'])
  assert.equal(r.code, 0, r.out)
  assert.match(strip(r.out), /PROJ-1: recorded as it reads now/)
  assert.match(fs.readFileSync(snapshot, 'utf8'), /AC2: keep the cart time/)
  const gate = designed()
  assert.equal(gate.code, 0, gate.out)
  assert.ok(m.record('drift').designedAt)
})

test('rig pr stops on a ticket changed after the design gate, before opening anything', () => {
  editTwg(s => { s.issues['PROJ-1'].title = 'Edit cart quantities' })
  const r = rig(['pr', '--work', 'drift'])
  assert.equal(r.code, 1, r.out)
  assert.match(strip(r.out), /PROJ-1 changed since it was recorded, so the pull request waits:/)
  assert.match(strip(r.out), /-# PROJ-1: Edit carts\n\+# PROJ-1: Edit cart quantities/)
  assert.equal(rig(['ticket', '--accept', '--work', 'drift']).code, 0)
})

test('a ticket the tracker will not answer for is said, and the gate goes on', () => {
  editTwg(s => { s.present = false })
  try {
    const r = designed()
    assert.equal(r.code, 0, r.out)
    assert.match(strip(r.out), /PROJ-1: could not read it to check for changes since it was recorded/)
  } finally { editTwg(s => { s.present = true }) }
})

test('a work with nothing recorded has its ticket recorded at the gate, to tell later changes by', () => {
  fs.rmSync(snapshot)
  const r = designed()
  assert.equal(r.code, 0, r.out)
  assert.match(strip(r.out), /recorded PROJ-1 as it reads now, to tell later changes by/)
  assert.ok(fs.existsSync(snapshot))
})
