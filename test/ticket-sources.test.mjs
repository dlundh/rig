// What a ticket points at, gathered into the context doc at `rig new --key` for the agent to read
// before the Direction (DESIGN.md decision 249): the parent, the linked tickets and the documents
// linked in the description.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { ticketSources, sourcesBlock } from '../bin/sources.mjs'
import { relatedTickets } from '../bin/jira.mjs'
import { readJson } from './harness.mjs'
import { billingInstall } from './billing-install.mjs'

// In the shape of twg 1.5.0's answer to `--fields parent,issuelinks`, keys and names invented.
const FIELDS = {
  parent: { key: 'PROJ-7', fields: { summary: 'The epic' } },
  issuelinks: [
    { type: { name: 'Cloners', inward: 'is cloned by', outward: 'clones' }, outwardIssue: { key: 'PROJ-4', fields: { summary: 'The original' } } },
    { type: { name: 'Relates', inward: 'relates to', outward: 'relates to' }, inwardIssue: { key: 'IDEA-9', fields: { summary: 'The idea' } } },
    { type: { name: 'Broken' } },
  ],
}

test('a Jira ticket\'s parent and links are read with the word for the way each runs, and an odd one is left out', () => {
  assert.deepEqual(relatedTickets(FIELDS), [
    { key: 'PROJ-7', title: 'The epic', relation: 'parent' },
    { key: 'PROJ-4', title: 'The original', relation: 'clones' },
    { key: 'IDEA-9', title: 'The idea', relation: 'relates to' },
  ])
  assert.deepEqual(relatedTickets({}), [])
})

test('the sources are the related tickets, then each URL in the description once, without the ticket itself', () => {
  const body = 'See the proposal (https://example.sharepoint.com/doc.pdf). Also https://acme.atlassian.net/browse/PROJ-1, ' +
    'https://acme.atlassian.net/browse/PROJ-10 and https://example.sharepoint.com/doc.pdf again.'
  const sources = ticketSources('PROJ-1', { body, related: relatedTickets(FIELDS) })
  assert.deepEqual(sources.map(s => s.ref), ['PROJ-7', 'PROJ-4', 'IDEA-9', 'https://example.sharepoint.com/doc.pdf', 'https://acme.atlassian.net/browse/PROJ-10'])
  assert.equal(sourcesBlock('PROJ-1', []), '')
  assert.match(sourcesBlock('PROJ-1', sources), /^\*\*Read before the spec\.\*\* PROJ-1 points at these\./)
})

const m = billingInstall('rig-sources-')
const { dataRoot, rig, cleanup } = m
after(cleanup)

test('rig new --key ends the Problem with what the ticket points at, to read before the Direction', () => {
  const file = path.join(dataRoot, 'rig.json')
  fs.writeFileSync(file, JSON.stringify({ ...readJson(file), tracker: { acme: { kind: 'jira', project: 'PROJ', type: 'Story' } } }, null, 2))
  const state = readJson(m.twgStateFile)
  state.issues['PROJ-1'] = {
    title: 'Edit carts', body: 'Customers want this. Proposal: https://example.sharepoint.com/doc.pdf', comments: [],
    related: [{ key: 'PROJ-4', title: 'The original', relation: 'clones' }],
  }
  fs.writeFileSync(m.twgStateFile, JSON.stringify(state))
  const r = rig(['new', 'sourced', '--key', 'PROJ-1', '--type', 'feat'])
  assert.equal(r.code, 0, r.out)
  const doc = fs.readFileSync(path.join(dataRoot, 'work', 'sourced', 'context.md'), 'utf8')
  assert.match(doc, /Customers want this\. Proposal: https:\/\/example\.sharepoint\.com\/doc\.pdf\n\n\*\*Read before the spec\.\*\* PROJ-1 points at these\.[^\n]*\n\n- PROJ-4 \(clones\): The original\n- https:\/\/example\.sharepoint\.com\/doc\.pdf\n/)
})

test('a ticket that points at nothing leaves the Problem as the ticket says it', () => {
  const state = readJson(m.twgStateFile)
  state.issues['PROJ-2'] = { title: 'Plain', body: 'Just this.', comments: [] }
  fs.writeFileSync(m.twgStateFile, JSON.stringify(state))
  assert.equal(rig(['new', 'plain', '--key', 'PROJ-2', '--type', 'feat']).code, 0)
  assert.doesNotMatch(fs.readFileSync(path.join(dataRoot, 'work', 'plain', 'context.md'), 'utf8'), /Read before the spec/)
})
