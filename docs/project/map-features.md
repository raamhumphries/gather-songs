# Map Features (as of v0.11.24)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** The map has evolved significantly since v0.11.24; the current shape lives in `src/c/map/` (see [../operational/component-map.md](../operational/component-map.md)). This file captures the historical feature set. For the latest incremental changes, browse the changelog entries under `docs/changelog/`.

---

### Overview
Advanced creator networking map with filtering, search, and location management.

### Core Components

#### 1. **CreatorMap** (Main)
- Leaflet 1.9.4 with dynamic import (SSR-safe)
- Dark CartoDB basemap with brightness filter
- Custom colored markers based on expertise
- Click-to-set-location for authenticated users
- Auto-zoom to filtered creators
- LayerGroup for efficient marker management

#### 2. **MapFilters**
- Multi-select dropdowns for expertise/looking_for tags
- Real-time filtering with useMemo optimization
- Active filter counter badge
- Clear all filters button
- Collapsible glassmorphic panel

#### 3. **MapSearch**
- Nominatim API integration (Israel-focused)
- Autocomplete with 300ms debouncing
- Bounding box support for area zoom
- Hebrew results (Accept-Language: he)
- Dropdown with location icons

#### 4. **SetLocationModal**
- Reverse geocoding for address display
- Editable location label
- Coordinates preview
- Updates profile.map_lat/map_lng/map_location_label
- Auto-enables show_on_map

### Marker Colors by Category
```typescript
Singer/Vocalist    → Cyan gradient (#00E5FF → #0BA5FF)
Producer/Engineer  → Violet gradient (#A855F7 → #7E22CE)
Musician/Player    → Lime gradient (#AAFF00 → #84CC16)
Writer/Composer    → Amber gradient (#FFB800 → #F59E0B)
Default/Mixed      → Cyan-Violet gradient
```

### Popup Features
- Profile avatar (if available)
- Display name + username
- City/location label
- Bio (truncated to 100 chars)
- Expertise tags (up to 6, cyan)
- Looking-for tags (up to 6, violet)
- "View Profile" button (always visible)
- "Send Message" button (authenticated only)
- "Login to Contact" hint (guests)

### Access Control
**Guests:**
- ✅ View map and all markers
- ✅ Filter by tags
- ✅ Search locations
- ✅ View full popups
- ❌ Cannot send messages
- ❌ Cannot set location

**Authenticated Users:**
- ✅ All guest features
- ✅ Send messages to creators
- ✅ Click map to set location
- ✅ Hint: "Click the map to set your location"

### Performance Optimizations
- useMemo for available tags (computed once)
- useMemo for filtered creators (recompute only when filters change)
- LayerGroup.clearLayers() + batch add (efficient marker updates)
- Debounced search (300ms)
- Dynamic Leaflet import (no SSR bundle bloat)

### Database Integration
**Query:**
```typescript
.from('profiles')
.select(`
  id, username, display_name, avatar_url, bio, city,
  map_lat, map_lng, map_location_label,
  expertise_tags:profile_expertise_tags(tag),
  looking_for_tags:profile_looking_for_tags(tag)
`)
.eq('show_on_map', true)  // Only users who opted in
.not('map_lat', 'is', null)  // Only users with location
```

**Update Location:**
```typescript
.update({
  map_lat: lat,
  map_lng: lng,
  map_location_label: label,
  show_on_map: true
})
.eq('id', userId)
```
