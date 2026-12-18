/**
 * src/test/profile-edit-form.render.test.tsx  (v0.11.89 — status-board U-2 / U-4)
 *
 * The rebuilt profile editor:
 *   - link fields: typed links are normalised (bare host → https://),
 *     empty → null, an invalid link blocks saving with a clear error;
 *   - banner field: hidden behind an explanation until m019 (OT-6);
 *     once supported, `cover_url` is part of the update;
 *   - removing the avatar saves `avatar_url: null`;
 *   - image picker rejects non-images and oversized files before upload.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: () => ({
      update: (payload: unknown) => ({ eq: async () => { mocks.update(payload); return { error: null } } }),
      delete: () => ({ eq: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
    }),
    rpc: async () => ({ error: null }),
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: 'https://cdn/x.jpg' } }) }) },
  }),
}))
vi.mock('@/lib/geo', () => ({ geocodeIsrael: async () => null }))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, refresh: vi.fn(), back: vi.fn() }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { ProfileEditForm } from '@/c/pro/ProfileEditForm'

const PROFILE = {
  id: 'p1', username: 'noa', display_name: 'נועה', bio: '', city: '',
  avatar_url: 'https://cdn/avatar.jpg', instagram_url: 'https://instagram.com/old',
}

function renderForm(coverSupported: boolean, profile: Record<string, string> = PROFILE) {
  render(<ProfileEditForm profile={profile as never} expertiseTags={[]} lookingForTags={[]} coverSupported={coverSupported} />)
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'profile_edit.submit_btn' }))

describe('<ProfileEditForm> (v0.11.89)', () => {
  beforeEach(() => {
    mocks.update.mockReset()
  })

  it('normalises links and saves empty ones as null', async () => {
    renderForm(false)
    await userEvent.type(screen.getByLabelText('profile.link_youtube'), 'youtube.com/@noa')
    await userEvent.clear(screen.getByLabelText('profile.link_instagram'))
    await save()
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(mocks.update.mock.calls[0][0]).toMatchObject({
      youtube_url: 'https://youtube.com/@noa',
      instagram_url: null,
      website_url: null,
    })
    expect(mocks.push).toHaveBeenCalledWith('/pro/noa')
  })

  it('blocks saving on an invalid link and says which one', async () => {
    renderForm(false)
    await userEvent.type(screen.getByLabelText('profile.link_website'), 'javascript:alert(1)')
    await save()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('profile_edit.link_invalid'.replace('{field}', 'profile.link_website'))
  })

  it('explains the banner is unavailable before m019 and never sends cover_url', async () => {
    renderForm(false)
    expect(screen.getByText('profile_edit.cover_unavailable')).toBeTruthy()
    await save()
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('cover_url')
  })

  it('includes cover_url once the column exists', async () => {
    renderForm(true, { ...PROFILE, cover_url: 'https://cdn/cover.jpg' })
    expect(screen.queryByText('profile_edit.cover_unavailable')).toBeNull()
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ cover_url: 'https://cdn/cover.jpg' })
  })

  it('removing the avatar saves avatar_url: null', async () => {
    renderForm(false)
    await userEvent.click(screen.getByRole('button', { name: 'profile_edit.image_remove' }))
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ avatar_url: null })
  })

  it('rejects a non-image and an oversized image before any upload', () => {
    const { container } = render(
      <ProfileEditForm profile={PROFILE as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} />,
    )
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } })
    expect(screen.getByText('profile_edit.image_not_image')).toBeTruthy()

    const big = new File(['x'], 'big.jpg', { type: 'image/jpeg' })
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 })
    fireEvent.change(input, { target: { files: [big] } })
    expect(screen.getByText('profile_edit.image_too_large')).toBeTruthy()
  })
})

// v0.11.116 (m024) — "קצת עליי" (U-7) and "open to collaborate".
describe('<ProfileEditForm> about-me line + open switch', () => {
  beforeEach(() => { mocks.update.mockReset() })

  it('before m024: explains, and never sends the new fields', async () => {
    renderForm(false)
    expect(screen.getByText('profile_edit.extras_unavailable')).toBeTruthy()
    expect(screen.queryByRole('switch')).toBeNull()
    await save()
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('tagline')
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('open_to_collab')
  })

  it('after m024: saves the trimmed line and the switch', async () => {
    render(<ProfileEditForm profile={{ ...PROFILE, tagline: '', open_to_collab: false } as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} extrasSupported />)
    await userEvent.type(screen.getByLabelText('profile_edit.field_tagline'), '  זמרת מחיפה  ')
    const sw = screen.getByRole('switch')
    expect(sw.getAttribute('aria-checked')).toBe('false')
    await userEvent.click(sw)
    expect(sw.getAttribute('aria-checked')).toBe('true')
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ tagline: 'זמרת מחיפה', open_to_collab: true })
  })

  it('an emptied line is saved as null', async () => {
    render(<ProfileEditForm profile={{ ...PROFILE, tagline: 'ישן', open_to_collab: true } as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} extrasSupported />)
    await userEvent.clear(screen.getByLabelText('profile_edit.field_tagline'))
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ tagline: null, open_to_collab: true })
  })
})

// v0.11.124 (m028) — the main role + professional details.
describe('<ProfileEditForm> main role + professional details', () => {
  beforeEach(() => { mocks.update.mockReset() })

  it('before m028: says they are coming, and never sends the new fields', async () => {
    render(<ProfileEditForm profile={PROFILE as never} expertiseTags={['זמר/זמרת']} lookingForTags={[]} coverSupported={false} />)
    expect(screen.getByText('details.unavailable')).toBeTruthy()
    await save()
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('primary_role')
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('role_details')
  })

  it('after m028: saves the main role and only the details asked for the ticked roles', async () => {
    render(
      <ProfileEditForm
        profile={PROFILE as never}
        expertiseTags={['זמר/זמרת', 'מפיק/ה מוזיקלי/ת']}
        lookingForTags={[]}
        coverSupported={false}
        detailsSupported
        roleDetails={{ voice: 'alto', turnaround: 'week' }}
      />,
    )
    // The same role shows twice: in the expertise list, and as a main-role choice (inside the details section).
    const inDetails = (name: string) => screen.getAllByRole('button', { name }).find((b) => b.closest('section'))!
    const inExpertise = (name: string) => screen.getAllByRole('button', { name }).find((b) => !b.closest('section'))!
    await userEvent.click(inDetails('זמר/זמרת'))
    await userEvent.click(screen.getByRole('switch', { name: 'details.field.remote' }))
    // Untick "producer" in the expertise list: its question (turnaround) is dropped on save.
    await userEvent.click(inExpertise('מפיק/ה מוזיקלי/ת'))
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({
      primary_role: 'זמר/זמרת',
      role_details: { voice: 'alto', remote: true },
    })
    expect(mocks.update.mock.calls[0][0].role_details).not.toHaveProperty('turnaround')
  })
})

// v0.11.126 (P-3) — the services.
describe('<ProfileEditForm> services', () => {
  beforeEach(() => { mocks.update.mockReset() })

  it('saves the services of the ticked roles only', async () => {
    render(
      <ProfileEditForm
        profile={PROFILE as never}
        expertiseTags={['מיקסר/ת']}
        lookingForTags={[]}
        coverSupported={false}
        detailsSupported
        servicesSupported
        services={[{ code: 'mastering', note: 'יום עבודה' }, { code: 'cover_art' }]}
      />,
    )
    await userEvent.click(screen.getByRole('switch', { name: 'services.kind.mixing' }))
    await save()
    expect(mocks.update.mock.calls[0][0].services).toEqual([{ code: 'mastering', note: 'יום עבודה' }, { code: 'mixing' }])
  })

  it('without the column, never sends services', async () => {
    render(
      <ProfileEditForm profile={PROFILE as never} expertiseTags={['מיקסר/ת']} lookingForTags={[]} coverSupported={false} detailsSupported />,
    )
    expect(screen.getByText('services.unavailable')).toBeTruthy()
    await save()
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('services')
  })
})

describe('<ProfileEditForm> image descriptions (v0.11.149, A11Y-1 / m037)', () => {
  beforeEach(() => { mocks.update.mockReset() })

  it('before m037: no description field, and the update never names the columns', async () => {
    renderForm(true, { ...PROFILE, cover_url: 'https://cdn/cover.jpg' })
    expect(screen.queryByLabelText('image_alt.label_avatar')).toBeNull()
    expect(screen.queryByLabelText('image_alt.label_banner')).toBeNull()
    await save()
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('avatar_alt')
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('cover_alt')
  })

  it('after m037: each image has its own named field; the descriptions are cleaned and saved', async () => {
    render(<ProfileEditForm profile={{ ...PROFILE, cover_url: 'https://cdn/cover.jpg', avatar_alt: '', cover_alt: '' } as never} expertiseTags={[]} lookingForTags={[]} coverSupported altSupported />)
    const banner = screen.getByLabelText('image_alt.label_banner') as HTMLInputElement
    const photo = screen.getByLabelText('image_alt.label_avatar') as HTMLInputElement
    expect(photo.maxLength).toBe(300)
    await userEvent.type(banner, '  נוף   של ים  ')
    await userEvent.type(photo, 'נועה עם גיטרה')
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ cover_alt: 'נוף של ים', avatar_alt: 'נועה עם גיטרה' })
  })

  it('a removed image takes its description with it', async () => {
    render(<ProfileEditForm profile={{ ...PROFILE, avatar_alt: 'נועה עם גיטרה' } as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} altSupported />)
    await userEvent.click(screen.getByRole('button', { name: 'profile_edit.image_remove' }))
    expect(screen.queryByLabelText('image_alt.label_avatar')).toBeNull()
    await save()
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ avatar_url: null, avatar_alt: null })
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty('cover_alt')
  })

  it('remove, then pick another picture: the field starts empty (the old text does not carry over)', async () => {
    const created = URL.createObjectURL
    URL.createObjectURL = () => 'blob:new'
    try {
      const { container } = render(<ProfileEditForm profile={{ ...PROFILE, avatar_alt: 'נועה עם גיטרה' } as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} altSupported />)
      await userEvent.click(screen.getByRole('button', { name: 'profile_edit.image_remove' }))
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await userEvent.upload(input, new File(['x'], 'dog.png', { type: 'image/png' }))
      expect((screen.getByLabelText('image_alt.label_avatar') as HTMLInputElement).value).toBe('')
    } finally {
      URL.createObjectURL = created
    }
  })
})
