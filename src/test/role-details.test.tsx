/**
 * src/test/role-details.test.tsx  (v0.11.124 — role-based profiles, stage 2a)
 *
 * The professional details (m028 `role_details`): which questions each
 * role gets, that every choice has a label in both languages, that junk
 * never reaches a profile, the facts strip, and the editor section
 * (switches and visible choices only).
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { TRANSLATIONS_CSV } from '@/i18n/translations.generated'
import { parseCsv } from '@/i18n/parseCsv'
import { ROLE_KIND, profileLayout, type RoleKind } from '@/lib/profileRoles'
import {
  DETAIL_FIELDS, FIELDS_BY_KIND, MANY_MAX, cleanDetails, detailFacts, detailsToSave, fieldsFor,
  type DetailField, type RoleDetails,
} from '@/lib/roleDetails'

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { RoleDetailsEditor } from '@/c/pro/RoleDetailsEditor'

const ROWS = new Map(parseCsv(TRANSLATIONS_CSV).map((r) => [r[0], r]))
const has = (key: string) => Boolean(ROWS.get(key)?.[1]) && Boolean(ROWS.get(key)?.[2])
const t = (key: string) => ROWS.get(key)?.[1] ?? key

describe('roleDetails', () => {
  it('every role kind has questions, and every field and choice has labels in both languages', () => {
    for (const kind of new Set(Object.values(ROLE_KIND))) expect(FIELDS_BY_KIND[kind].length, kind).toBeGreaterThan(0)
    for (const [field, def] of Object.entries(DETAIL_FIELDS)) {
      expect(has(`details.field.${field}`), field).toBe(true)
      expect(has(`details.fact.${field}`), field).toBe(true)
      if (def.type !== 'switch' && field !== 'styles') {
        for (const code of def.options) expect(has(`details.opt.${field}.${code}`), `${field}.${code}`).toBe(true)
      }
    }
  })

  it('cleanDetails keeps known fields and choices only', () => {
    expect(cleanDetails({
      voice: 'alto', languages: ['he', 'klingon', 'he', 'en'], remote: true, sessions: false,
      turnaround: 'yesterday', hacker: '<script>', styles: ['פופ'],
    })).toEqual({ voice: 'alto', languages: ['he', 'en'], remote: true, styles: ['פופ'] })
    expect(cleanDetails(null)).toEqual({})
    expect(cleanDetails(['alto'])).toEqual({})
    expect((cleanDetails({ instruments: DETAIL_FIELDS.instruments.options }).instruments as string[]).length).toBe(MANY_MAX)
  })

  it('saves only the fields asked for the ticked roles; nothing left → null', () => {
    const d: RoleDetails = { voice: 'alto', turnaround: 'week', remote: true }
    expect(detailsToSave(d, ['singer'])).toEqual({ voice: 'alto', remote: true })
    expect(detailsToSave(d, ['coach'])).toBeNull()
  })

  it('fields: main role first, each once', () => {
    expect(fieldsFor(['singer', 'player'] as RoleKind[])).toEqual(['voice', 'languages', 'venues', 'remote', 'instruments', 'level', 'sessions'])
  })

  it('facts: switches by name, choices by label, templates framed, capped', () => {
    const d: RoleDetails = { turnaround: 'week', remote: true, studio: true, region: 'north' }
    expect(detailFacts(d, ['producer'], t, 'he')).toEqual(['זמן עבודה: שבוע', 'אולפן משלי', 'אזור: צפון', 'עבודה מרחוק'])
    expect(detailFacts({ voice: 'alto', languages: ['he', 'en'] }, ['singer'], t, 'he')).toEqual(['אלט', 'שפות: עברית · אנגלית'])
    expect(detailFacts(d, ['producer'], t, 'he', 2)).toHaveLength(2)
  })

  it('the main role decides the family when it is one of the person\'s roles', () => {
    const tags = ['זמר/זמרת', 'מפיק/ה מוזיקלי/ת', 'מיקסר/ת']
    expect(profileLayout(tags).family).toBe('service')
    const sung = profileLayout(tags, 'זמר/זמרת')
    expect(sung).toMatchObject({ family: 'artist', kind: 'singer' })
    expect(sung.roles[0]).toBe('זמר/זמרת')
    expect(sung.kinds).toEqual(['singer', 'producer', 'mix'])
    // A main role that's no longer ticked is ignored.
    expect(profileLayout(tags, 'DJ').family).toBe('service')
  })
})

function Harness({ tags, supported = true, start = {} as RoleDetails, onSave }: { tags: string[]; supported?: boolean; start?: RoleDetails; onSave?: (d: RoleDetails, p: string | null) => void }) {
  const [details, setDetails] = useState<RoleDetails>(start)
  const [primary, setPrimary] = useState<string | null>(null)
  onSave?.(details, primary)
  return <RoleDetailsEditor supported={supported} expertiseTags={tags} primaryRole={primary} onPrimaryRole={setPrimary} details={details} onDetails={setDetails} />
}

describe('<RoleDetailsEditor>', () => {
  it('before m028: says it is coming, asks nothing', () => {
    render(<Harness tags={['זמר/זמרת']} supported={false} />)
    expect(screen.getByText('details.unavailable')).toBeTruthy()
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('no roles ticked: points to the expertise list', () => {
    render(<Harness tags={[]} />)
    expect(screen.getByText('details.pick_roles_first')).toBeTruthy()
  })

  it('a singer is asked the singer questions: visible choices and switches', async () => {
    let last: RoleDetails = {}
    render(<Harness tags={['זמר/זמרת']} onSave={(d) => { last = d }} />)
    // One role → no main-role choice.
    expect(screen.queryByRole('group', { name: 'details.primary_label' })).toBeNull()
    const voice = screen.getByRole('group', { name: 'details.field.voice' })
    expect(voice).toBeTruthy()
    expect(screen.queryByRole('group', { name: /details.field.turnaround/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'details.opt.voice.alto' }))
    await userEvent.click(screen.getByRole('button', { name: 'details.opt.voice.tenor' }))
    await userEvent.click(screen.getByRole('button', { name: 'details.opt.languages.he' }))
    await userEvent.click(screen.getByRole('switch', { name: 'details.field.remote' }))
    expect(last).toEqual({ voice: 'tenor', languages: ['he'], remote: true })
    expect(screen.getByRole('button', { name: 'details.opt.voice.tenor' }).getAttribute('aria-pressed')).toBe('true')
    // Pressing the chosen one again clears it.
    await userEvent.click(screen.getByRole('button', { name: 'details.opt.voice.tenor' }))
    expect(last.voice).toBeUndefined()
  })

  it('more than one role: the main role is a visible choice and the questions follow the roles', async () => {
    let primary: string | null = null
    render(<Harness tags={['זמר/זמרת', 'מפיק/ה מוזיקלי/ת']} onSave={(_, p) => { primary = p }} />)
    expect(screen.getByRole('group', { name: /details.primary_label/ })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'details.field.voice' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'details.field.turnaround' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'מפיק/ה מוזיקלי/ת' }))
    expect(primary).toBe('מפיק/ה מוזיקלי/ת')
  })

  it('a long list stops at the cap', async () => {
    render(<Harness tags={['כותב/ת מילים']} start={{ styles: ['פופ', 'רוק', 'מזרחית', 'ים-תיכונית', 'ג\'אז', 'אלקטרוני'] } as Partial<Record<DetailField, string[]>>} />)
    const styles = screen.getByRole('group', { name: /details.field.styles/ })
    const off = [...styles.querySelectorAll('button')].filter((b) => b.getAttribute('aria-pressed') === 'false')
    expect(off.every((b) => (b as HTMLButtonElement).disabled)).toBe(true)
  })
})
