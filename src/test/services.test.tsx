/**
 * src/test/services.test.tsx  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * The service page of the approved design:
 *   - services are stored as known codes only (junk dropped, each once,
 *     at most 8, a note ≤ 200), and only for the person's roles;
 *   - every service has a name and a line in both languages;
 *   - the editor: one switch per service of the person's roles; a service
 *     that's on asks turnaround / remote / note; before m028 it says so;
 *   - the cards; "request a quote" builds a message draft and links to the
 *     inbox (guests: sign in first, same draft);
 *   - the inbox's message box starts with that draft and keeps its lines.
 */

import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen, fireEvent, within } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import {
  SERVICES_BY_KIND, SERVICES_MAX, cleanServices, servicesFor, servicesToSave,
  quoteMessage, quoteHref, draftFromParam, type Service,
} from '@/lib/services'
import { ServicesEditor } from '@/c/pro/ServicesEditor'
import { ProfileServices } from '@/c/pro/ProfileServices'
import { QuoteRequest } from '@/c/pro/QuoteRequest'
import { ProfileSectionNav } from '@/c/pro/ProfileSectionNav'

const id = (k: string) => k

describe('services — what is stored', () => {
  it('keeps only known codes, each once, with known turnarounds and a short note', () => {
    expect(cleanServices([
      { code: 'mixing', turnaround: 'week', remote: true, note: '  שני סבבי תיקונים  ' },
      { code: 'mixing', turnaround: 'month' },
      { code: 'hacking' },
      { code: 'mastering', turnaround: 'tomorrow', remote: 'yes', note: 'x'.repeat(250) },
      'junk', null, [],
    ])).toEqual([
      { code: 'mixing', turnaround: 'week', remote: true, note: 'שני סבבי תיקונים' },
      { code: 'mastering', note: 'x'.repeat(200) },
    ])
    expect(cleanServices({ code: 'mixing' })).toEqual([])
  })

  it(`at most ${SERVICES_MAX}`, () => {
    const many = SERVICES_BY_KIND.visual.concat(SERVICES_BY_KIND.business).map((code) => ({ code }))
    expect(cleanServices(many)).toHaveLength(SERVICES_MAX)
  })

  it('saves only the services of the ticked roles; none → null', () => {
    const mine: Service[] = [{ code: 'mixing' }, { code: 'cover_art' }]
    expect(servicesToSave(mine, ['mix'])).toEqual([{ code: 'mixing' }])
    expect(servicesToSave(mine, ['singer'])).toBeNull()
    expect(servicesFor(['mix', 'producer'])).toEqual(['mixing', 'mastering', 'production', 'arrangement', 'beats'])
  })

  it('every service has a name and a line, in Hebrew and English', () => {
    const csv = readFileSync(path.resolve(__dirname, '../i18n/translations.csv'), 'utf8')
    const row = (key: string) => csv.split('\n').find((l) => l.startsWith(`${key},`))
    for (const code of Object.values(SERVICES_BY_KIND).flat()) {
      for (const key of [`services.kind.${code}`, `services.desc.${code}`]) {
        const line = row(key)
        expect(line, key).toBeTruthy()
        expect(line!.split(',').length, key).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('request a quote — the draft', () => {
  it('one line per answer, the note after a blank line, and a footer', () => {
    const msg = quoteMessage({ code: 'mixing', when: 'month', have: ['lyrics', 'stems'], note: '  שיר בלדה  ' }, id)
    expect(msg.split('\n')).toEqual([
      'quote.msg.service', 'quote.msg.when', 'quote.msg.have', '', 'שיר בלדה', '', 'quote.msg.footer',
    ])
    expect(quoteMessage({ code: null, when: null, have: [], note: '' }, id).split('\n')).toEqual(['quote.msg.hello', '', 'quote.msg.footer'])
  })

  it('fills in the chosen values', () => {
    const t = (k: string) => ({ 'quote.msg.service': 'S:{v}', 'quote.msg.have': 'H:{v}', 'services.kind.mixing': 'מיקס', 'quote.have.lyrics': 'מילים', 'quote.have.demo': 'דמו' } as Record<string, string>)[k] ?? k
    const msg = quoteMessage({ code: 'mixing', when: null, have: ['lyrics', 'demo'], note: '' }, t)
    expect(msg.split('\n').slice(0, 2)).toEqual(['S:מיקס', 'H:מילים, דמו'])
  })

  it('the inbox link carries the draft; a draft from the URL is trimmed and capped', () => {
    expect(quoteHref('p 1', 'א\nב&c')).toBe('/inbox?to=p%201&text=%D7%90%0A%D7%91%26c')
    expect(draftFromParam(['  hi  ', 'x'])).toBe('hi')
    expect(draftFromParam('y'.repeat(2500))).toHaveLength(2000)
    expect(draftFromParam(undefined)).toBe('')
  })
})

describe('<ServicesEditor>', () => {
  it('before m028: says the services are coming', () => {
    render(<ServicesEditor supported={false} expertiseTags={['מיקסר/ת']} primaryRole={null} services={[]} onServices={vi.fn()} />)
    expect(screen.getByText('services.unavailable')).toBeTruthy()
  })

  it('a switch per service of the roles; switching one on asks its details', () => {
    const onServices = vi.fn()
    const { rerender } = render(
      <ServicesEditor supported expertiseTags={['מיקסר/ת']} primaryRole={null} services={[]} onServices={onServices} />,
    )
    const switches = screen.getAllByRole('switch')
    expect(switches.map((s) => s.getAttribute('aria-labelledby') && document.getElementById(s.getAttribute('aria-labelledby')!)?.textContent))
      .toEqual(['services.kind.mixing', 'services.kind.mastering'])
    fireEvent.click(switches[0])
    expect(onServices).toHaveBeenLastCalledWith([{ code: 'mixing' }])

    rerender(<ServicesEditor supported expertiseTags={['מיקסר/ת']} primaryRole={null} services={[{ code: 'mixing' }]} onServices={onServices} />)
    fireEvent.click(screen.getByRole('button', { name: 'details.opt.turnaround.week' }))
    expect(onServices).toHaveBeenLastCalledWith([{ code: 'mixing', turnaround: 'week' }])
    fireEvent.change(screen.getByLabelText('services.note_label'), { target: { value: 'עם שני סבבי תיקונים' } })
    expect(onServices).toHaveBeenLastCalledWith([{ code: 'mixing', note: 'עם שני סבבי תיקונים' }])
    // Switching it off removes it.
    fireEvent.click(screen.getAllByRole('switch')[0])
    expect(onServices).toHaveBeenLastCalledWith([])
  })
})

describe('the profile — cards, quote, section bar', () => {
  const SERVICES: Service[] = [{ code: 'mixing', turnaround: 'two_weeks', remote: true }, { code: 'mastering', note: 'מוכן לספוטיפיי תוך יום' }]

  it('cards: the name, the person\'s line or the default one, turnaround and remote', () => {
    render(<ProfileServices username="omer" services={SERVICES} isOwnProfile={false} canAdd locale="he" t={id} />)
    const cards = screen.getAllByRole('listitem')
    expect(cards[0].textContent).toBe('services.kind.mixingservices.desc.mixingdetails.fact.turnarounddetails.fact.remote')
    expect(cards[1].textContent).toBe('services.kind.masteringמוכן לספוטיפיי תוך יום')
  })

  it('no services: nothing for visitors, a prompt for the owner', () => {
    const { container, rerender } = render(<ProfileServices username="omer" services={[]} isOwnProfile={false} canAdd locale="he" t={id} />)
    expect(container.textContent).toBe('')
    rerender(<ProfileServices username="omer" services={[]} isOwnProfile canAdd locale="he" t={id} />)
    expect(screen.getByRole('link', { name: 'services.add' }).getAttribute('href')).toBe('/pro/omer/edit#services-editor')
  })

  it('request a quote: visible choices → a link to the inbox with the draft', () => {
    render(<QuoteRequest profileId="p1" services={SERVICES} headingKey="role.cta.mix" isAuthenticated />)
    expect(screen.getByRole('heading', { name: 'role.cta.mix' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'services.kind.mastering' }))
    fireEvent.click(screen.getByRole('button', { name: 'quote.when.asap' }))
    fireEvent.click(screen.getByRole('button', { name: 'quote.have.stems' }))
    fireEvent.change(screen.getByLabelText('quote.q.note'), { target: { value: 'אלבום של 8 שירים' } })
    const href = screen.getByRole('link', { name: 'quote.continue' }).getAttribute('href')!
    const url = new URL(href, 'https://x')
    expect(url.pathname).toBe('/inbox')
    expect(url.searchParams.get('to')).toBe('p1')
    expect(url.searchParams.get('text')!.split('\n')).toEqual([
      'quote.msg.service', 'quote.msg.when', 'quote.msg.have', '', 'אלבום של 8 שירים', '', 'quote.msg.footer',
    ])
  })

  it('a guest signs in first and lands on the same draft', () => {
    render(<QuoteRequest profileId="p1" services={[SERVICES[0]]} headingKey="role.cta.mix" isAuthenticated={false} />)
    const href = screen.getByRole('link', { name: 'quote.continue_signin' }).getAttribute('href')!
    const returnTo = new URL(href, 'https://x').searchParams.get('returnTo')!
    expect(returnTo.startsWith('/inbox?to=p1&text=')).toBe(true)
    // One service → chosen already, so the draft names it.
    expect(new URL(returnTo, 'https://x').searchParams.get('text')!.split('\n')[0]).toBe('quote.msg.service')
  })

  it('the section bar shows only with two parts or more', () => {
    const { container, rerender } = render(<ProfileSectionNav label="nav" links={[{ id: 'songs', label: 'שירים' }]} />)
    expect(container.textContent).toBe('')
    rerender(<ProfileSectionNav label="nav" links={[{ id: 'services', label: 'מה אני עושה' }, { id: 'songs', label: 'שירים' }]} />)
    const nav = screen.getByRole('navigation', { name: 'nav' })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#services', '#songs'])
  })
})
