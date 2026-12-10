// doctor on a data root shared with others (DESIGN.md decision 246): an open work someone else
// started, whose folder is not on this machine, is theirs, and doctor says one line about all
// of them instead of a warning each. Who started a work is read off the data root's history.
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { makeInstall } from './harness.mjs'

const { tmp, dataRoot, workRoot, rig, env, cleanup } = makeInstall({ inProcess: true, prefix: 'rig-own-works-', localConfig: true })
after(cleanup)

// A teammate is someone whose commits carry another address.
const teammate = { ...env, GIT_AUTHOR_EMAIL: 'them@acme.example', GIT_COMMITTER_EMAIL: 'them@acme.example' }
const me = { ...env, GIT_AUTHOR_EMAIL: 'you@acme.example', GIT_COMMITTER_EMAIL: 'you@acme.example' }
// Moved aside rather than deleted, so a test can put a folder back as `rig restore` would: these
// works attach no repos, and a restore has nothing to rebuild for one.
const aside = path.join(tmp, 'aside')
const goneFromHere = id => { fs.mkdirSync(aside, { recursive: true }); fs.renameSync(path.join(workRoot, id), path.join(aside, id)) }
const backHere = id => fs.renameSync(path.join(aside, id), path.join(workRoot, id))

before(() => {
  const init = rig(['init', '--data-root', dataRoot, '--work-root', workRoot,
    '--orgs', 'acme', '--tracker', 'acme=none', '--email', 'you@acme.example'], { env: me })
  assert.equal(init.code, 0, init.out)
  for (const id of ['theirs-1', 'theirs-2']) {
    const r = rig(['new', id, '--title', `Their work ${id}`, '--no-ticket'], { env: teammate })
    assert.equal(r.code, 0, r.out)
    goneFromHere(id)
  }
  const r = rig(['new', 'mine', '--title', 'My work', '--no-ticket'], { env: me })
  assert.equal(r.code, 0, r.out)
})

test('a teammate\'s open works with no folder here are one note, and none is warned of by id', () => {
  const r = rig(['doctor'], { env: me })
  assert.match(r.out, /2 open work\(s\) started by others, with no folder on this machine — not checked here/)
  assert.doesNotMatch(r.out, /theirs-\d: work folder missing/)
  assert.match(r.out, /all clear/)
})

test('a work this machine started still warns when its folder is gone', () => {
  goneFromHere('mine')
  const r = rig(['doctor'], { env: me })
  assert.match(r.out, /mine: work folder missing but not closed — `rig restore mine`/)
  assert.equal(r.code, 1)
  backHere('mine')
})

test('a teammate\'s work restored here is this machine\'s to check like any other', () => {
  backHere('theirs-1')
  const r = rig(['doctor'], { env: me })
  assert.match(r.out, /1 open work\(s\) started by others/)
  fs.writeFileSync(path.join(workRoot, 'theirs-1', 'scratch.md'), 'not rig\'s\n')
  assert.match(rig(['doctor'], { env: me }).out, /theirs-1: unmanaged entry "scratch\.md"/)
})
