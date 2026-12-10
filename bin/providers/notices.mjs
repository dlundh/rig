// Ticket comments an org opts into beyond the ones rig always writes (DESIGN.md decision 248):
// what `tracker.<org>.comments` may say, and whether it asks for a comment at an event. rig
// always comments when a work opens on a ticket and when it lands or is abandoned; between the
// two it says nothing, unless the org lists the events it wants told here. Pure.

// The events rig can tell a ticket of, in the order a work meets them: the design gate recorded
// (`rig save --designed`), and a stage landed in the work branch (`rig stage --land`).
export const NOTICE_EVENTS = ['designed', 'stageLanded']

// What `comments` gets wrong, as sentences. `can` is whether the provider comments at all; one
// that cannot has every list refused, so a list is never silently ignored.
export function noticeProblems (config, org, { can, label }) {
  const list = config?.comments
  if (list === undefined) return []
  if (!can) return [`tracker for ${org} is ${label}, and rig comments on no ${label} ticket: remove "comments" from rig.json`]
  if (!Array.isArray(list) || !list.every(e => typeof e === 'string')) {
    return [`tracker for ${org} has "comments" in rig.json that is not a list of events (${NOTICE_EVENTS.join(', ')})`]
  }
  return list.filter(e => !NOTICE_EVENTS.includes(e))
    .map(e => `tracker for ${org} has "${e}" in comments in rig.json, which is not an event rig tells a ticket of: ${NOTICE_EVENTS.join(', ')}`)
}

// Whether `config` asks for a comment at `event`. A list with a problem asks for none of them:
// doctor says what is wrong, and nothing is written until it is fixed.
export const commentsAt = (config, event, { can = true, label = '' } = {}) =>
  !noticeProblems(config, '', { can, label }).length && (config?.comments || []).includes(event)

// The list as doctor says it, in the order rig meets the events, or null when unset or empty.
export function describeNotices (config) {
  const list = Array.isArray(config?.comments) ? config.comments : []
  const said = NOTICE_EVENTS.filter(e => list.includes(e))
  return said.length ? said.join(', ') : null
}
