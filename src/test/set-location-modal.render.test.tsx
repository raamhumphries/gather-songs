/**
 * src/test/set-location-modal.render.test.tsx  (v0.11.103 — C-11 behaviour lock)
 *
 * Written BEFORE splitting `src/c/map/SetLocationModal.tsx` (689 lines)
 * and run unchanged after. The "set my location" dialog on /map:
 *   - closed → nothing; click mode (coords given) → reverse-geocoded
 *     label, alternatives hidden behind a toggle;
 *   - keyboard mode (NaN coords) → the three methods: address search,
 *     GPS, manual lat / lng — each with its errors;
 *   - save: city update (when one was detected) then the
 *     `update_my_map_location` RPC; failure keeps the dialog open;
 *   - Escape / backdrop / cancel close; state resets on reopen.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  geocode: vi.fn(),
  reverse: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('@/lib/geo', () => ({ geocodeIsrael: mocks.geocode, reverseGeocodeIsrael: mocks.reverse }))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: () => ({ update: (p: unknown) => { mocks.update(p); return { eq: (c: string, v: string) => { mocks.eq(c, v); return Promise.resolve({ error: null }) } } } }),
    rpc: mocks.rpc,
  }),
}))
vi.mock('focus-trap-react', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { SetLocationModal } from '@/c/map/SetLocationModal'

function open(props: Partial<React.ComponentProps<typeof SetLocationModal>> = {}) {
  const onClose = vi.fn()
  const onSuccess = vi.fn()
  const all = { isOpen: true, onClose, onSuccess, userId: 'u1', lat: NaN, lng: NaN, ...props }
  const view = render(<SetLocationModal {...all} />)
  return { ...view, onClose, onSuccess, props: all }
}

const save = () => screen.getByText('setloc.save_btn_short').closest('button')!
const status = () => screen.getByRole('status')

beforeEach(() => {
  mocks.geocode.mockReset()
  mocks.reverse.mockReset().mockResolvedValue({ lat: 0, lng: 0, label: 'רחוב הרצל, חיפה', city: 'חיפה' })
  mocks.update.mockReset()
  mocks.eq.mockReset()
  mocks.rpc.mockReset().mockResolvedValue({ error: null })
})

describe('opening', () => {
  it('closed → renders nothing', () => {
    const { container } = render(<SetLocationModal isOpen={false} onClose={() => {}} userId="u1" />)
    expect(container.innerHTML).toBe('')
  })

  it('click mode: shows the coordinates, the reverse-geocoded label, alternatives behind a toggle', async () => {
    open({ lat: 32.8, lng: 35.0 })
    expect(mocks.reverse).toHaveBeenCalledWith(32.8, 35.0)
    expect(status().textContent).toContain('32.80000, 35.00000')
    await waitFor(() => expect(status().textContent).toContain('רחוב הרצל, חיפה'))
    expect((screen.getByLabelText('setloc.label_optional_heading') as HTMLInputElement).value).toBe('רחוב הרצל, חיפה')
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.getByText('setloc.help_existing')).toBeTruthy()
    fireEvent.click(screen.getByText('setloc.toggle_show_alts'))
    expect(screen.getByRole('tablist')).toBeTruthy()
    expect(screen.getByText('setloc.toggle_hide_alts').getAttribute('aria-expanded')).toBe('true')
    expect(save().disabled).toBe(false)
  })

  it('keyboard mode: no coordinates yet, the methods are shown, save is disabled', () => {
    open()
    expect(mocks.reverse).not.toHaveBeenCalled()
    expect(status().textContent).toContain('setloc.no_location_yet')
    expect(screen.getByText('setloc.help_initial')).toBeTruthy()
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
    expect(save().disabled).toBe(true)
  })
})

describe('address search', () => {
  it('too short → error; the button stays disabled', () => {
    open()
    const input = screen.getByLabelText('setloc.search_heading')
    fireEvent.change(input, { target: { value: 'א' } })
    expect((screen.getByLabelText('setloc.search_aria') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert').textContent).toBe('setloc.search_error_too_short')
  })

  it('found → coordinates and label from the result (Enter key)', async () => {
    mocks.geocode.mockResolvedValue({ lat: 31.77, lng: 35.21, label: 'ירושלים', city: 'ירושלים' })
    open()
    const input = screen.getByLabelText('setloc.search_heading')
    fireEvent.change(input, { target: { value: 'ירושלים' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(status().textContent).toContain('31.77000, 35.21000'))
    expect(mocks.geocode).toHaveBeenCalledWith('ירושלים')
    expect((screen.getByLabelText('setloc.label_optional_heading') as HTMLInputElement).value).toBe('ירושלים')
    expect(save().disabled).toBe(false)
  })

  it('not found / failure → their errors', async () => {
    mocks.geocode.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('net'))
    open()
    const input = screen.getByLabelText('setloc.search_heading')
    fireEvent.change(input, { target: { value: 'אין כזה' } })
    fireEvent.click(screen.getByLabelText('setloc.search_aria'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('setloc.search_error_not_found'))
    fireEvent.click(screen.getByLabelText('setloc.search_aria'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('setloc.search_error_generic'))
  })
})

describe('GPS', () => {
  const setGeo = (impl: unknown) => Object.defineProperty(navigator, 'geolocation', { value: impl, configurable: true })

  it('inside Israel → coordinates + reverse geocode', async () => {
    setGeo({ getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 32.08, longitude: 34.78 } }) })
    open()
    fireEvent.click(screen.getByRole('tab', { name: 'GPS' }))
    await act(async () => { fireEvent.click(screen.getByText('setloc.gps_use_current')) })
    expect(status().textContent).toContain('32.08000, 34.78000')
    expect(mocks.reverse).toHaveBeenCalledWith(32.08, 34.78)
  })

  it('outside Israel and permission denied → errors, no coordinates', () => {
    setGeo({ getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 48.85, longitude: 2.35 } }) })
    open()
    fireEvent.click(screen.getByRole('tab', { name: 'GPS' }))
    fireEvent.click(screen.getByText('setloc.gps_use_current'))
    expect(screen.getByRole('alert').textContent).toBe('setloc.gps_outside_israel')
    expect(status().textContent).toContain('setloc.no_location_yet')
    setGeo({ getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) => fail({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }) })
    fireEvent.click(screen.getByText('setloc.gps_use_current'))
    expect(screen.getByRole('alert').textContent).toBe('setloc.gps_denied')
  })
})

describe('manual entry', () => {
  it('invalid / outside Israel / valid (comma decimals)', () => {
    open()
    fireEvent.click(screen.getByRole('tab', { name: 'setloc.tab_manual_label' }))
    const lat = screen.getByLabelText('setloc.manual_lat_label')
    const lng = screen.getByLabelText('setloc.manual_lng_label')
    const apply = screen.getByText('setloc.manual_apply')
    fireEvent.change(lat, { target: { value: 'abc' } })
    fireEvent.change(lng, { target: { value: '35' } })
    fireEvent.click(apply)
    expect(screen.getByRole('alert').textContent).toBe('setloc.manual_invalid_numbers')
    fireEvent.change(lat, { target: { value: '40' } })
    fireEvent.click(apply)
    expect(screen.getByRole('alert').textContent).toBe('setloc.manual_out_of_israel_short')
    fireEvent.change(lat, { target: { value: '32,1' } })
    fireEvent.change(lng, { target: { value: '34,8' } })
    fireEvent.click(apply)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(status().textContent).toContain('32.10000, 34.80000')
    expect(mocks.reverse).toHaveBeenCalledWith(32.1, 34.8)
  })
})

describe('manual help text (§0.11.103-A)', () => {
  it('shows the allowed range with no stray "$" before it', () => {
    open()
    fireEvent.click(screen.getByRole('tab', { name: 'setloc.tab_manual_label' }))
    const help = screen.getByText((text) => text.includes('setloc.manual_help'))
    expect(help.textContent).toBe('setloc.manual_help')
    expect(help.textContent?.startsWith('$')).toBe(false)
  })
})

describe('save', () => {
  it('updates the city, calls the RPC, then onSuccess + onClose', async () => {
    const { onSuccess, onClose } = open({ lat: 32.8, lng: 35.0 })
    await waitFor(() => expect(status().textContent).toContain('רחוב הרצל'))
    await act(async () => { fireEvent.click(save()) })
    expect(mocks.update).toHaveBeenCalledWith({ city: 'חיפה' })
    expect(mocks.eq).toHaveBeenCalledWith('id', 'u1')
    expect(mocks.rpc).toHaveBeenCalledWith('update_my_map_location', {
      p_show_on_map: true, p_map_lat: 32.8, p_map_lng: 35.0, p_map_location_label: 'רחוב הרצל, חיפה',
    })
    expect(onSuccess).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('no city detected → no city update; an RPC failure keeps the dialog open', async () => {
    mocks.reverse.mockResolvedValue(null)
    mocks.rpc.mockResolvedValue({ error: new Error('db down') })
    const { onClose, onSuccess } = open({ lat: 32.8, lng: 35.0 })
    await act(async () => { fireEvent.click(save()) })
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.rpc).toHaveBeenCalledWith('update_my_map_location', expect.objectContaining({ p_map_location_label: null }))
    expect(screen.getByRole('alert').textContent).toBe('db down')
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('closing', () => {
  it('Escape, the backdrop, the close button and cancel all close', () => {
    const { onClose, container } = open()
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(container.querySelector('[aria-hidden="true"].absolute')!)
    fireEvent.click(screen.getByLabelText('setloc.close_window_aria'))
    fireEvent.click(screen.getByText('setloc.btn_cancel'))
    expect(onClose).toHaveBeenCalledTimes(4)
  })

  it('closing resets what was typed; reopening starts clean', () => {
    const { rerender, props } = open()
    fireEvent.change(screen.getByLabelText('setloc.search_heading'), { target: { value: 'חיפה' } })
    rerender(<SetLocationModal {...props} isOpen={false} />)
    rerender(<SetLocationModal {...props} isOpen />)
    expect((screen.getByLabelText('setloc.search_heading') as HTMLInputElement).value).toBe('')
  })
})
