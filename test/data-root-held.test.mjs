// A machine that holds its commits to a data root instead of pushing each one (DESIGN.md
// decision 245): `"push": "held"` on the root's entry in rig.local.json. Real git, a local
// bare remote, no network.
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { makeInstall } from './harness.mjs'

const { tmp, dataRoot, workRoot, rig, gitMust, cleanup } = makeInstall({ inProcess: true, prefix: 'rig-held-', localConfig: true })
after(cleanup)

const localFile = path.join(tmp, 'rig.local.json')
const remote = path.join(tmp, 'rig-data-remote.git')
const other = path.join(tmp, 'other-machine')
const lastCommit = dir => gitMust(dir, 'log', '-1', '--format=%s')
const ahead = () => Number(gitMust(dataRoot, 'rev-list', '--count', '@{u}..HEAD'))
const edit = text => fs.appendFileSync(path.join(dataRoot, 'work', 't1', 'context.md'), `\n${text}\n`)
const setPush = mode => {
  const local = JSON.parse(fs.readFileSync(localFile, 'utf8'))
  for (const entry of Object.values(local.dataRoots)) {
    if (mode) entry.push = mode
    else delete entry.push
  }
  fs.writeFileSync(localFile, JSON.stringify(local, null, 2) + '\n')
}

before(() => {
  const init = rig(['init', '--data-root', dataRoot, '--work-root', workRoot,
    '--orgs', 'acme', '--tracker', 'acme=none', '--email', 'you@acme.example'])
  assert.equal(init.code, 0, init.out)
  gitMust(tmp, 'init', '-q', '--bare', '-b', 'main', remote)
  gitMust(dataRoot, 'remote', 'add', 'origin', remote)
  gitMust(dataRoot, 'push', '-q', '-u', 'origin', 'main')
  gitMust(tmp, 'clone', '-q', remote, other)
  setPush('held')
})

test('a held data root commits each command and pushes none of them', () => {
  const pushed = lastCommit(remote)
  let r = rig(['new', 't1', '--title', 'One work', '--no-ticket'])
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /data root: committed [0-9a-f]{7}, 1 commit\(s\) held here — `rig save --push` sends them/)
  edit('A second edit.')
  r = rig(['save', '--work', 't1', '-m', 'second'])
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /2 commit\(s\) held here/)
  assert.equal(lastCommit(remote), pushed, 'origin has seen nothing')
  assert.equal(ahead(), 2)
})

test('doctor says the commits are held, not that they failed to push', () => {
  const r = rig(['doctor'])
  assert.match(r.out, /data root holds 2 commit\(s\) on this machine — `rig save --push` sends them/)
  assert.match(r.out, /data root holds its commits on this machine \("push": "held"\)/)
  assert.doesNotMatch(r.out, /unpushed commit/)
})

test('held commits stay on top of what another machine pushed meanwhile', () => {
  fs.writeFileSync(path.join(other, 'ELSEWHERE.md'), 'from the other machine\n')
  gitMust(other, 'add', '-A')
  gitMust(other, 'commit', '-q', '-m', 'other machine')
  gitMust(other, 'push', '-q')

  edit('A third edit.')
  const r = rig(['save', '--work', 't1', '-m', 'third'])
  assert.equal(r.code, 0, r.out)
  assert.doesNotMatch(r.out, /behind and \d+ ahead of origin — left alone/, 'held commits ahead of origin are expected, not a warning')
  assert.match(r.out, /3 commit\(s\) held here/)
  assert.equal(lastCommit(remote), 'other machine', 'still nothing of ours sent')
  assert.ok(fs.existsSync(path.join(dataRoot, 'ELSEWHERE.md')), 'rebased onto what the other machine pushed')
  assert.equal(Number(gitMust(dataRoot, 'rev-list', '--count', 'HEAD..@{u}')), 0)
})

test('rig save --push sends what is held, from outside any work', () => {
  const r = rig(['save', '--push'])
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /data root: pushed [0-9a-f]{7}, committed earlier and pushed/)
  assert.equal(lastCommit(remote), 'rig save t1: third')
  assert.equal(ahead(), 0)
})

test('rig save --push inside a work commits the tree and pushes it in one go', () => {
  edit('Pushed at once.')
  const r = rig(['save', '--work', 't1', '--push', '-m', 'at once'])
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /data root: committed [0-9a-f]{7} and pushed/)
  assert.equal(lastCommit(remote), 'rig save t1: at once')
})

test('--push takes no value', () => {
  const r = rig(['save', '--push=yes'])
  assert.equal(r.code, 1)
  assert.match(r.out, /--push takes no value/)
})

test('a push mode doctor does not know is said, and read as each', () => {
  setPush('sometimes')
  try {
    edit('Pushed as each.')
    let r = rig(['save', '--work', 't1', '-m', 'each'])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /and pushed/)
    r = rig(['doctor'])
    assert.match(r.out, /"push": "sometimes" on its dataRoots entry is neither "each" nor "held"/)
  } finally { setPush('held') }
})

test('without "push", every command pushes, as before', () => {
  setPush(null)
  try {
    edit('Each again.')
    const r = rig(['save', '--work', 't1', '-m', 'default'])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /data root: committed [0-9a-f]{7} and pushed/)
    assert.equal(lastCommit(remote), 'rig save t1: default')
  } finally { setPush('held') }
})
