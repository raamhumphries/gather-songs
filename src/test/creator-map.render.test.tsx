/**
 * src/test/creator-map.render.test.tsx  (v0.11.98)
 *
 * Behaviour lock for `<CreatorMap>` (the /map page body), written
 * BEFORE the C-8 split and run unchanged after it. The Leaflet hooks
 * and the child panels are fakes that record their props, so this pins
 * the shell: tag lists, tag + distance filtering, clear-all (incl. the
 * one-shot re-fit), the pick-mode bridge into the map click handler,
 * hover hint + pick banner, self controls / guest CTA, the keyboard
 * "place my pin" path, drop-pin → modal, remove-from-map RPC, search →
 * fitBounds / setView, the team menu and its handlers, and the help.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'

type Props = Record<string, unknown>
type Creator = {
  id: string; username: string; display_name: string | null
  expertise_tags: string[] | null; looking_for_tags: string[] | null
  map_lat: number; map_lng: number
}

const mocks = vi.hoisted(() => ({
  leaflet: null as null | Props,
  markers: null as null | Props,
  distanceInput: null as null | Props,
  filters: null as null | Props,
  search: null as null | Props,
  list: null as null | Props,
  legend: null as null | Props,
  modal: null as null | Props,
  teamMenu: null as null | Props,
  focusRaw: vi.fn(),
  distance: {
    distance: { source: 'none', center: null as null | { lat: number; lng: number }, radiusKm: 25 },
    isPickingDistanceCenter: false,
    setIsPickingDistanceCenter: vi.fn(),
    isPickingDistanceCenterRef: { current: false },
    resetDistance: vi.fn(),
    applyPickedCenter: vi.fn(),
    handleDistanceSourceChange: vi.fn(),
    handleDistanceRadiusChange: vi.fn(),
    handleStartPickingCenter: vi.fn(),
  },
  map: { fitBounds: vi.fn(), setView: vi.fn() },
  mapRef: { current: null as HTMLDivElement | null },
  rpc: vi.fn(async () => ({ error: null })),
}))

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, dir: 'rtl', locale: 'he' }) }))
vi.mock('@/lib/sb/client', () => ({ createClient: () => ({ rpc: mocks.rpc }) }))
vi.mock('@/c/ui/ResultsAnnouncer', () => ({
  ResultsAnnouncer: ({ count }: { count: number }) => <div data-testid="announcer">{count}</div>,
}))
vi.mock('@/c/map/useLeafletMap', () => ({
  useLeafletMap: (p: Props) => {
    mocks.leaflet = p
    return {
      mapRef: mocks.mapRef, mapInstanceRef: { current: mocks.map }, clusterGroupRef: { current: null },
      markersByIdRef: { current: new Map() }, selfMarkerRef: { current: null }, distanceCircleRef: { current: null },
      distanceCenterMarkerRef: { current: null }, mapReady: true,
    }
  },
}))
vi.mock('@/c/map/useDistanceFilter', () => ({
  useDistanceFilter: (p: Props) => { mocks.distanceInput = p; return mocks.distance },
}))
vi.mock('@/c/map/useCreatorMarkers', () => ({
  useCreatorMarkers: (p: Props) => { mocks.markers = p; return { focusCreator: mocks.focusRaw } },
}))
vi.mock('@/c/map/MapFilters', () => ({ MapFilters: (p: Props) => { mocks.filters = p; return <div data-testid="filters" /> } }))
vi.mock('@/c/map/MapSearch', () => ({ MapSearch: (p: Props) => { mocks.search = p; return null } }))
vi.mock('@/c/map/CreatorList', () => ({ CreatorList: (p: Props) => { mocks.list = p; return null } }))
vi.mock('@/c/map/CreatorMapLegend', () => ({ CreatorMapLegend: (p: Props) => { mocks.legend = p; return null } }))
vi.mock('@/c/map/SetLocationModal', () => ({
  SetLocationModal: (p: Props) => { mocks.modal = p; return p.isOpen ? <div data-testid="modal" /> : null },
}))
vi.mock('@/c/map/AddToTeamMenu', () => ({ AddToTeamMenu: (p: Props) => { mocks.teamMenu = p; return <div data-testid="team-menu" /> } }))
vi.mock('leaflet', () => ({ default: { latLngBounds: (a: unknown, b: unknown) => ({ a, b }) } }))

import { CreatorMap } from '@/c/map/CreatorMap'

const c = (id: string, exp: string[] | null, look: string[] | null, lat = 32, lng = 34.8): Creator => ({
  id, username: `u${id}`, display_name: id === '2' ? null : `Name ${id}`,
  expertise_tags: exp, looking_for_tags: look, map_lat: lat, map_lng: lng,
})
const CREATORS = [
  c('1', ['זמר/ת', 'גיטריסט/ית'], ['מפיק/ה'], 32.08, 34.78),   // Tel Aviv
  c('2', ['מפיק/ה'], ['זמר/ת'], 31.77, 35.21),                 // Jerusalem
  c('3', null, null, 32.79, 34.99),                            // Haifa
]

const teamHandlers = {
  teams: [{ id: 't1' }],
  addCreatorToTeam: vi.fn(async () => {}),
  removeCreatorFromTeam: vi.fn(async () => {}),
  createTeamAndAddCreator: vi.fn(async () => {}),
}

function renderMap(props: Props = {}) {
  return render(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated {...props} />)
}
const filtered = () => (mocks.markers!.filteredCreators as Creator[]).map((x) => x.id)

describe('<CreatorMap> behaviour lock (C-8)', () => {
  beforeEach(() => {
    for (const k of ['leaflet', 'markers', 'distanceInput', 'filters', 'search', 'list', 'legend', 'modal', 'teamMenu'] as const) mocks[k] = null
    mocks.distance = {
      ...mocks.distance,
      distance: { source: 'none', center: null, radiusKm: 25 },
      isPickingDistanceCenter: false,
      isPickingDistanceCenterRef: { current: false },
    }
    mocks.distance.resetDistance.mockClear()
    mocks.distance.setIsPickingDistanceCenter.mockClear()
    mocks.distance.applyPickedCenter.mockClear()
    mocks.focusRaw.mockClear()
    mocks.map.fitBounds.mockClear()
    mocks.map.setView.mockClear()
    mocks.rpc.mockClear()
  })

  it('tag lists are unique + sorted; filters get counts and the distance bag', () => {
    renderMap({ currentUserMapLocation: { lat: 1, lng: 2, label: 'x' } })
    expect(mocks.filters).toMatchObject({
      availableExpertiseTags: ['גיטריסט/ית', 'זמר/ת', 'מפיק/ה'],
      availableLookingForTags: ['זמר/ת', 'מפיק/ה'],
      selectedExpertise: [],
      selectedLookingFor: [],
      filteredCount: 3,
      totalCount: 3,
      currentUserMapLocation: { lat: 1, lng: 2, label: 'x' },
      distance: mocks.distance.distance,
      isPickingCenter: false,
      onDistanceSourceChange: mocks.distance.handleDistanceSourceChange,
      onDistanceRadiusChange: mocks.distance.handleDistanceRadiusChange,
      isOpen: false,
    })
    expect(mocks.distanceInput).toMatchObject({ mapReady: true, currentUserMapLocation: { lat: 1, lng: 2, label: 'x' } })
    expect(screen.getByTestId('announcer').textContent).toBe('3')
  })

  it('tag filters: any-of within a group, both groups must match', () => {
    renderMap()
    act(() => { (mocks.filters!.onExpertiseChange as (v: string[]) => void)(['מפיק/ה', 'זמר/ת']) })
    expect(filtered()).toEqual(['1', '2'])
    act(() => { (mocks.filters!.onLookingForChange as (v: string[]) => void)(['זמר/ת']) })
    expect(filtered()).toEqual(['2'])
    expect(mocks.filters!.filteredCount).toBe(1)
    expect(mocks.list).toMatchObject({ selectedExpertise: ['מפיק/ה', 'זמר/ת'], selectedLookingFor: ['זמר/ת'] })
    expect(screen.getByTestId('announcer').textContent).toBe('1')
  })

  it('distance filter applies only with a source and a finite center', () => {
    mocks.distance.distance = { source: 'pick', center: { lat: 32.08, lng: 34.78 }, radiusKm: 30 }
    const { rerender } = renderMap()
    expect(filtered()).toEqual(['1'])
    mocks.distance.distance = { source: 'pick', center: { lat: 32.08, lng: 34.78 }, radiusKm: 100 }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated />)
    expect(filtered()).toEqual(['1', '2', '3'])
    mocks.distance.distance = { source: 'none', center: { lat: 32.08, lng: 34.78 }, radiusKm: 1 }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated />)
    expect(filtered()).toEqual(['1', '2', '3'])
    mocks.distance.distance = { source: 'pick', center: { lat: NaN, lng: 34 }, radiusKm: 1 }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated />)
    expect(filtered()).toEqual(['1', '2', '3'])
  })

  it('unfiltered list is the same array; legend gets the used categories', () => {
    renderMap()
    expect(mocks.markers!.filteredCreators).toBe(CREATORS)
    expect(Array.isArray(mocks.legend!.usedCategories)).toBe(true)
    expect((mocks.legend!.usedCategories as string[]).length).toBeGreaterThan(0)
    expect(mocks.legend!.isOnMap).toBe(true)
  })

  it('clear all filters resets tags + distance and requests a re-fit', () => {
    renderMap()
    const refit = mocks.markers!.requestRefitRef as { current: boolean }
    // A fresh `creators` prop already requested one re-fit.
    expect(refit.current).toBe(true)
    refit.current = false
    act(() => { (mocks.filters!.onExpertiseChange as (v: string[]) => void)(['מפיק/ה']) })
    act(() => { (mocks.list!.onClearFilters as () => void)() })
    expect(mocks.distance.resetDistance).toHaveBeenCalledTimes(1)
    expect(refit.current).toBe(true)
    expect(mocks.filters!.selectedExpertise).toEqual([])
    expect(mocks.filters!.onClearFilters).toBe(mocks.list!.onClearFilters)
  })

  it('markers hook inputs; focusing a creator selects it and pans', () => {
    renderMap()
    expect(mocks.markers).toMatchObject({
      mapReady: true, isAuthenticated: true, currentUserId: '1', dir: 'rtl', locale: 'he',
      selfMarkerLabel: 'map.self_marker_label',
      popupLabels: {
        expertise: 'map.popup_expertise', lookingFor: 'map.popup_looking_for', profile: 'map.popup_profile',
        sendMessage: 'map.popup_send_message', signInToContact: 'map.popup_sign_in_to_contact',
        signInToContactTooltip: 'map.popup_sign_in_to_contact_tooltip',
      },
    })
    act(() => { (mocks.list!.onFocusCreator as (c: Creator) => void)(CREATORS[1]) })
    expect(mocks.focusRaw).toHaveBeenCalledWith(CREATORS[1])
    expect(mocks.list!.selectedCreatorId).toBe('2')
    act(() => { (mocks.markers!.onMarkerClick as (id: string) => void)('3') })
    expect(mocks.list!.selectedCreatorId).toBe('3')
  })

  it('pick mode reaches the map click handler; picked center is forwarded', () => {
    const { rerender } = renderMap()
    const ref = mocks.leaflet!.isPickingDistanceCenterRef as { current: boolean }
    expect(ref.current).toBe(false)
    expect(mocks.leaflet!.canPlace).toBe(true)
    mocks.distance = { ...mocks.distance, isPickingDistanceCenter: true }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated />)
    expect(ref.current).toBe(true)
    act(() => { (mocks.leaflet!.onPickDistanceCenter as (a: number, b: number) => void)(31, 35) })
    expect(mocks.distance.applyPickedCenter).toHaveBeenCalledWith(31, 35)
  })

  // v0.11.122 (§0.11.122-B) — the filters own the map while open.
  it('open filters: no search or my-pin overlays on the map; the legend (under the map) stays', () => {
    renderMap()
    mocks.search = null
    mocks.legend = null
    act(() => { (mocks.filters!.onOpenChange as (o: boolean) => void)(true) })
    expect(mocks.filters!.isOpen).toBe(true)
    expect(mocks.search).toBeNull()
    expect(screen.queryByText('map.add_pin_keyboard_btn')).toBeNull()
    expect(mocks.legend).not.toBeNull()
    act(() => { (mocks.filters!.onOpenChange as (o: boolean) => void)(false) })
    expect(mocks.search).not.toBeNull()
  })

  it('picking a point closes the filters; the pick brings them back', () => {
    renderMap()
    act(() => { (mocks.filters!.onOpenChange as (o: boolean) => void)(true) })
    act(() => { (mocks.filters!.onStartPickingCenter as () => void)() })
    expect(mocks.distance.handleStartPickingCenter).toHaveBeenCalled()
    expect(mocks.filters!.isOpen).toBe(false)
    act(() => { (mocks.leaflet!.onPickDistanceCenter as (a: number, b: number) => void)(31, 35) })
    expect(mocks.distance.applyPickedCenter).toHaveBeenCalledWith(31, 35)
    expect(mocks.filters!.isOpen).toBe(true)
  })

  it('hover hint follows the mode; pick banner can cancel', () => {
    const { rerender } = renderMap()
    act(() => { (mocks.leaflet!.onHover as (p: { x: number; y: number }) => void)({ x: 10, y: 20 }) })
    expect(screen.getByText('map.placeself_hover_tip')).toBeTruthy()
    mocks.distance = { ...mocks.distance, isPickingDistanceCenter: true }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId="1" isAuthenticated />)
    expect(screen.getByText('map.pickref_hover_tip')).toBeTruthy()
    expect(screen.getByText('map.pickref_banner')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'map.pickref_cancel_aria' }))
    expect(mocks.distance.setIsPickingDistanceCenter).toHaveBeenCalledWith(false)
    expect(mocks.filters!.isPickingCenter).toBe(true)
  })

  it('guests: no hover hint, join CTA, guest help text', () => {
    renderMap({ currentUserId: null, isAuthenticated: false })
    act(() => { (mocks.leaflet!.onHover as (p: { x: number; y: number }) => void)({ x: 1, y: 1 }) })
    expect(screen.queryByText('map.placeself_hover_tip')).toBeNull()
    const cta = screen.getByRole('link', { name: 'map.guest_join_btn' })
    expect(cta.getAttribute('href')).toBe('/?auth=register&reason=map')
    expect(screen.getByText('map.help_join_guest')).toBeTruthy()
    expect(mocks.leaflet!.canPlace).toBe(false)
    expect(mocks.legend!.isOnMap).toBe(false)
  })

  it('signed in, not on the map: add-pin texts, no remove button', () => {
    renderMap({ currentUserId: '9' })
    expect(screen.getByText('map.add_pin_tooltip')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'map.add_pin_keyboard_btn' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'map.remove_self_btn' })).toBeNull()
    expect(screen.getByText('map.help_join_authed')).toBeTruthy()
  })

  it('keyboard place-pin opens the modal without coordinates; close clears it', () => {
    renderMap()
    expect(screen.getByText('map.update_pin_tooltip')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'map.update_pin_keyboard_btn' }))
    expect(screen.getByTestId('modal')).toBeTruthy()
    expect(Number.isNaN(mocks.modal!.lat as number)).toBe(true)
    expect(mocks.modal!.userId).toBe('1')
    act(() => { (mocks.modal!.onClose as () => void)() })
    expect(screen.queryByTestId('modal')).toBeNull()
  })

  it('clicking the map drops a pin at that spot', () => {
    renderMap()
    act(() => { (mocks.leaflet!.onDropMyPin as (a: number, b: number) => void)(31.5, 34.9) })
    expect(mocks.modal).toMatchObject({ isOpen: true, lat: 31.5, lng: 34.9 })
  })

  it('remove from map: confirm, RPC, reload; cancelled confirm does nothing', async () => {
    const reload = vi.fn()
    Object.defineProperty(window, 'location', { value: { ...window.location, reload }, configurable: true })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderMap()
    fireEvent.click(screen.getByRole('button', { name: 'map.remove_self_btn' }))
    expect(mocks.rpc).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'map.remove_self_btn' }))
    expect(confirmSpy).toHaveBeenLastCalledWith('map.confirm_remove_self')
    await waitFor(() => expect(reload).toHaveBeenCalled())
    expect(mocks.rpc).toHaveBeenCalledWith('update_my_map_location', {
      p_show_on_map: false, p_map_lat: null, p_map_lng: null, p_map_location_label: null,
    })
    confirmSpy.mockRestore()
  })

  it('search: bounds → fitBounds, no bounds → setView at 14', async () => {
    renderMap()
    const select = mocks.search!.onLocationSelect as (lat: number, lng: number, b?: number[]) => void
    select(32, 34, [31, 33, 34, 35])
    await waitFor(() => expect(mocks.map.fitBounds).toHaveBeenCalledWith({ a: [31, 34], b: [33, 35] }, { padding: [50, 50] }))
    select(32, 34)
    await waitFor(() => expect(mocks.map.setView).toHaveBeenCalledWith([32, 34], 14))
  })

  it('team menu: opens for a creator, handlers delegate, closes', async () => {
    renderMap({ teamHandlers })
    expect(mocks.list!.teamHandlers).toBe(teamHandlers)
    expect(mocks.list!.openTeamMenuCreatorId).toBeNull()
    const rect = { top: 1 } as DOMRect
    act(() => { (mocks.list!.onOpenTeamMenu as (c: Creator, r: DOMRect) => void)(CREATORS[1], rect) })
    expect(mocks.teamMenu).toMatchObject({ creatorId: '2', creatorName: 'u2', teams: teamHandlers.teams, anchorRect: rect })
    expect(mocks.list!.openTeamMenuCreatorId).toBe('2')
    await (mocks.teamMenu!.onAddToTeam as (t: string, c: string) => Promise<void>)('t1', '2')
    await (mocks.teamMenu!.onRemoveFromTeam as (t: string, c: string) => Promise<void>)('t1', '2')
    await (mocks.teamMenu!.onCreateTeamAndAdd as (n: string, c: string) => Promise<void>)('חדש', '2')
    expect(teamHandlers.addCreatorToTeam).toHaveBeenCalledWith('t1', '2')
    expect(teamHandlers.removeCreatorFromTeam).toHaveBeenCalledWith('t1', '2')
    expect(teamHandlers.createTeamAndAddCreator).toHaveBeenCalledWith('חדש', '2')
    act(() => { (mocks.teamMenu!.onClose as () => void)() })
    expect(screen.queryByTestId('team-menu')).toBeNull()
  })

  it('no team handlers: the menu never renders', () => {
    renderMap()
    act(() => { (mocks.list!.onOpenTeamMenu as (c: Creator, r: DOMRect) => void)(CREATORS[0], {} as DOMRect) })
    expect(screen.queryByTestId('team-menu')).toBeNull()
  })

  it('help section has its four headings', () => {
    renderMap()
    expect(screen.getByRole('heading', { name: 'map.help_title' })).toBeTruthy()
    for (const k of ['map.help_section_join', 'map.help_section_modify', 'map.help_section_find', 'map.help_section_distance']) {
      expect(screen.getByText(k)).toBeTruthy()
    }
  })

  it('v0.11.98 (§0.11.98-A) — entering pick mode never wipes the classes Leaflet put on the map', () => {
    const { rerender } = renderMap({ currentUserId: null, isAuthenticated: false })
    const el = mocks.mapRef.current!
    expect(el).toBeTruthy()
    // What Leaflet + the basemap code add after init.
    el.classList.add('leaflet-container', 'leaflet-touch', 'basemap-invert')
    mocks.distance = { ...mocks.distance, isPickingDistanceCenter: true }
    rerender(<CreatorMap creators={CREATORS as never} currentUserId={null} isAuthenticated={false} />)
    expect([...el.classList]).toEqual(expect.arrayContaining(['leaflet-container', 'leaflet-touch', 'basemap-invert']))
    // The crosshair cursor class sits on the wrapper instead.
    expect(el.parentElement!.className).toContain('cursor-crosshair')
  })

  // v0.11.128 (P-4b) — the details / services filter, added beside the
  // existing filters. The panel is a slot handed to MapFilters.
  describe('details / services filter', () => {
    const SINGERS = [
      c('a', ['זמר/זמרת'], null), c('b', ['זמר/זמרת'], null), c('d', ['DJ'], null),
    ].map((x, i) => ({ ...x, role_details: i === 0 ? { voice: 'alto', remote: true } : { voice: 'tenor' } }))
    type Slot = { props: { role: string | null; update: (k: string, v: string) => void } }

    it('before m028: no slot, and the map filters exactly as before', () => {
      render(<CreatorMap creators={SINGERS as never} currentUserId="1" isAuthenticated />)
      expect(mocks.filters!.detailSlot).toBeNull()
      expect(mocks.markers!.filteredCreators).toBe(SINGERS)
    })

    it('one role: a choice filters the markers and counts; clear-all resets it', () => {
      render(<CreatorMap creators={SINGERS as never} currentUserId="1" isAuthenticated detailsSupported />)
      expect((mocks.filters!.detailSlot as Slot).props.role).toBeNull()
      act(() => { (mocks.filters!.onExpertiseChange as (v: string[]) => void)(['זמר/זמרת']) })
      expect(filtered()).toEqual(['a', 'b'])
      act(() => { (mocks.filters!.detailSlot as Slot).props.update('d_voice', 'alto') })
      expect(filtered()).toEqual(['a'])
      expect(mocks.filters!.detailActiveCount).toBe(1)
      act(() => { (mocks.list!.onClearFilters as () => void)() })
      expect(mocks.filters!.detailActiveCount).toBe(0)
      expect(mocks.markers!.filteredCreators).toBe(SINGERS)
    })
  })

  // v0.11.129 (M-1) — city / local authority, added beside the filters.
  describe('city / local authority filter', () => {
    type Area = { shapes: unknown; counts: { index: number; count: number }[]; selectAuthority: (i: number | null) => void }
    const slot = () => ({ props: (mocks.filters!.areaSlot as { props: { area: Area } }).props.area })

    it('nothing chosen: the same array; a city filters the markers and counts; clear-all resets it', async () => {
      renderMap()
      expect(mocks.markers!.filteredCreators).toBe(CREATORS)
      await waitFor(() => expect(slot().props.shapes).not.toBeNull())
      // Creators 1 (Tel Aviv), 2 (Jerusalem), 3 (Haifa) — one city each.
      expect(slot().props.counts).toHaveLength(3)
      expect(mocks.markers!.filteredCreators).toBe(CREATORS)
      act(() => { slot().props.selectAuthority(slot().props.counts.find((c) => c.count === 1)!.index) })
      expect(filtered()).toHaveLength(1)
      expect(mocks.filters!.areaActiveCount).toBe(1)
      act(() => { (mocks.list!.onClearFilters as () => void)() })
      expect(mocks.filters!.areaActiveCount).toBe(0)
      expect(mocks.markers!.filteredCreators).toBe(CREATORS)
    })
  })
})
