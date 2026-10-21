/**
 * src/test/dash-matches.render.test.tsx  (v0.11.114)
 *
 * The dashboard's "matches for you" section: both columns, the shared
 * tags, profile / message links, and the two empty states.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'

vi.mock('next/image', () => ({ default: () => null }))

import { DashMatches } from '@/c/dash/DashMatches'

const t = (k: string) => k
const noa = { profileId: 'noa-id', username: 'noa', name: 'נועה', avatarUrl: null, city: 'חיפה', tags: ['מיקסר/ת'], openToCollab: true, tagline: 'מיקס לפולק' }

describe('DashMatches', () => {
  it('lists people with shared tags, profile and message links', () => {
    render(<DashMatches data={{ myExpertise: ['מיקסר/ת'], myLookingFor: ['DJ'], lookingForMe: [noa], forMe: [] }} username="me" locale="en" t={t} />)
    const col = screen.getByRole('region', { name: /dash\.matches_looking_for_you$/ })
    expect(within(col).getByRole('link', { name: 'נועה' }).getAttribute('href')).toBe('/en/pro/noa')
    expect(within(col).getByRole('link', { name: 'dash.matches_message_aria' }).getAttribute('href')).toBe('/en/inbox?to=noa-id')
    expect(within(col).getByText('Mixing engineer')).toBeTruthy()
    // v0.11.116 — the short line and the open badge.
    expect(within(col).getByText('מיקס לפולק')).toBeTruthy()
    expect(within(col).getByText('profile.open_to_collab')).toBeTruthy()
    const other = screen.getByRole('region', { name: /dash\.matches_you_look_for$/ })
    expect(within(other).getByText('dash.matches_none_yet')).toBeTruthy()
  })

  it('without my own tags, each side asks me to fill the profile', () => {
    render(<DashMatches data={{ myExpertise: [], myLookingFor: [], lookingForMe: [], forMe: [] }} username="me" locale="he" t={t} />)
    expect(screen.getByText(/dash\.matches_no_expertise/)).toBeTruthy()
    expect(screen.getByText(/dash\.matches_no_looking_for/)).toBeTruthy()
    for (const a of screen.getAllByRole('link', { name: 'dash.matches_fill_profile' })) expect(a.getAttribute('href')).toBe('/pro/me/edit')
  })
})
