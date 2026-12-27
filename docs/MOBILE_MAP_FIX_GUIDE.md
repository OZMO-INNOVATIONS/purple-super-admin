# PURPLE Flutter Map — Zoom Flickering Fix & Circular Avatar Markers Guide

> **Scope:** Apply these fixes in the Flutter mobile app repository (not mounted inside `/Users/jijin/Projects/purple-super-admin`).

## 1. Fix Zoom Flickering & Shaking (Root Causes)

1. **Keep `MapLibreMapController` stable for the entire screen lifecycle**
   - Store the controller in a `State` field or dedicated controller holder, never recreate it inside `build()` or on `BlocBuilder` rebuilds.
2. **Isolate the Map widget from unrelated state rebuilds**
   - Wrap `MapLibreMap` in a `RepaintBoundary` and separate it from bottom-nav, profile, filter, and modal state using `BlocSelector` / `buildWhen`.
3. **Never reload `styleString` on zoom or filter changes**
   - Pass a constant `styleString` (OpenFreeMap Liberty). Update markers/clusters via `setGeoJsonSource(...)` only.
4. **Stop async callbacks & location streams from overriding camera state**
   - Run the initial `animateCamera` **once** (`_hasCenteredInitially = true`).
   - Ignore stale location stream updates unless the user taps **Recenter**.
   - Cancel any in-flight camera animation / viewport fetch on dispose or new `onCameraIdle`.
5. **Debounce viewport queries**
   - Never query Supabase inside `onCameraMove` — only fetch nearby users inside `onCameraIdle` with a `300–400ms` debounce and request generation token (`final reqId = ++_latestReqId; if (reqId != _latestReqId) return;`).

## 2. Perfect Circular Avatar Markers (Flicker-Free)

- Render each marker with a **fixed square size** (e.g. `44x44`), `ClipOval`, `BoxFit.cover`, subtle Purple border (`#7B2CFF`, `2px`), and fallback initials widget.
- Pre-cache / rasterize each avatar into a MapLibre style image **once per `userId` + `avatarVersion`**, never re-downloading on zoom or pan.
- Use native MapLibre **GeoJSON clustering** (`cluster: true`, `clusterMaxZoom: 13`, `clusterRadius: 50`) so zooming smoothly transitions clusters without regenerating Flutter overlay widgets on every frame.
- Keep `iconAnchor: 'center'` and stable `user_id` identifiers.

## 3. Verification Checklist

- Zoom in/out rapidly 20+ times — zero flashing, shaking, or camera resets.
- Circular avatars remain crisp circles with `BoxFit.cover` and never reload during pan/zoom.
- Filters update GeoJSON source data **without** moving the camera.
- Disposing the screen cancels timers, location streams, and Realtime subscriptions.
- Run `flutter analyze` and relevant map widget/unit tests.
