import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Snapshot } from '../types'

const snapshot = atom({ plugin: 'usage-meter', key: 'snapshot' } as const, null, {
  shape: 'snapshot-1',
})
const isHidden = atom({ plugin: 'usage-meter', key: 'isHidden' } as const, false)

const LABEL: Record<string, string> = {
  five_hour: '5h',
  seven_day: '7d',
  spend_limit: 'spend',
}

const until = (iso: string | undefined, now: number): string => {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.parse(iso) - now) / 60000))
  if (mins >= 1440) return ` (resets ${Math.round(mins / 1440)}d)`
  if (mins >= 60) return ` (resets ${Math.round(mins / 60)}h)`
  return ` (resets ${mins}m)`
}

const text = (s: Snapshot, now: number): string => {
  const parts: string[] = []
  if (s.contextPercent !== null) parts.push(`ctx ${s.contextPercent}%`)
  for (const l of s.limits) {
    parts.push(`${LABEL[l.kind] ?? l.kind} ${l.percentUsed}%${until(l.resetsAt, now)}`)
  }
  if (s.usd !== null) parts.push(`$${s.usd.toFixed(2)}`)
  return parts.join(' · ')
}

const toSnapshot = (u: {
  context: { percent?: number }
  rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
  cost?: { usd: number }
}): Snapshot => ({
  contextPercent: u.context.percent ?? null,
  limits: u.rateLimits.map(l => ({
    kind: l.kind,
    percentUsed: l.percentUsed,
    resetsAt: l.resetsAt,
  })),
  usd: u.cost?.usd ?? null,
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'usage-meter',
      description: 'Show or hide the usage band above the prompt',
    })
    const s = toSnapshot(await $.session.usage())
    await update($, snapshot, () => s)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const s = toSnapshot(await $.session.usage())
    await update($, snapshot, () => s)
    if (s.limits.some(l => l.percentUsed >= 90)) {
      $.ui.toast('Claude usage limit above 90%')
    }
    return next(e)
  })

  on('command.run', { command: 'usage-meter' }, async $ => {
    const hidden = await read($, isHidden)
    await update($, isHidden, () => !hidden)
    return { text: hidden ? 'Usage band shown.' : 'Usage band hidden.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, snapshot)
    if (e.props.hasSurvey || s === null || (await read($, isHidden))) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const now = await $.clock.now()
    const hot = s.limits.some(l => l.percentUsed >= 80)

    return (
      <Box>
        <Text color={hot ? 'yellow' : undefined} dimColor={!hot}>
          {text(s, now)}
        </Text>
      </Box>
    )
  })
}
