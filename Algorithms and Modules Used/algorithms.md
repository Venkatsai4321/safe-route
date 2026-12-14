# Algorithms Used in SafeRoute

Every core algorithm below is implemented directly in the SafeRoute source tree with exact constants and complexity bounds verified from the codebase.

---

## 1. Haversine Great-Circle Geodesic Distance

- **Location:** `src/services/mapService.ts` (`haversineMeters`)
- **Purpose:** Computes accurate spherical surface distance (in meters) between two GPS latitude/longitude coordinates `(lat_1, lng_1)` and `(lat_2, lng_2)` for route scoring, safe haven proximity, and stationary movement detection.
- **Constants:**
  - `EARTH_RADIUS_M = 6,371,000` meters
- **Formula:**
  $$\Delta\phi = \text{rad}(lat_2 - lat_1), \quad \Delta\lambda = \text{rad}(lng_2 - lng_1)$$
  $$h = \sin^2\!\left(\frac{\Delta\phi}{2}\right) + \cos(\text{rad}(lat_1))\cos(\text{rad}(lat_2))\sin^2\!\left(\frac{\Delta\lambda}{2}\right)$$
  $$d = 2 R \arcsin\left(\min\!\left(1, \sqrt{h}\right)\right)$$
- **Complexity:** `O(1)` time, `O(1)` space.

---

## 2. Polyline Point-to-Segment Spatial Proximity Projection

- **Location:** `src/services/mapService.ts` (`pointToSegmentMeters`, `minDistanceToRouteMeters`)
- **Purpose:** Measures the shortest distance from any community hazard report or safe haven pin $P$ to a multi-point route polyline $[A_0, A_1, \dots, A_{n-1}]$.
- **How It Works:**
  1. Iterates across consecutive polyline segments $(A_i, A_{i+1})$.
  2. Projects coordinates into local tangent space scaled by $\cos\!\left(\text{rad}\left(\frac{A_{lat} + B_{lat}}{2}\right)\right)$ along longitude to account for latitude convergence.
  3. Computes clamped scalar projection parameter $t$:
     $$t = \text{clamp}\!\left(\frac{(P_x - A_x)(B_x - A_x) + (P_y - A_y)(B_y - A_y)}{(B_x - A_x)^2 + (B_y - A_y)^2},\; 0,\; 1\right)$$
  4. Interpolates the closest point $C = A + t(B - A)$ on the segment and returns `haversineMeters(P, C)`.
  5. Returns $\min_i \text{pointToSegmentMeters}(P, A_i, A_{i+1})$ across the entire route (`Infinity` if empty path).
- **Complexity:** `O(V)` time per point for a route with $V$ vertices, `O(1)` extra space.

---

## 3. Context-Aware Route Safety Scoring & Night-Travel Risk Ranking

- **Location:** `src/services/mapService.ts` (`evaluateRoutesSafety`)
- **Purpose:** Evaluates all candidate OSRM or synthetic corridors against live `active` community safety reports and ranks the safest route first rather than merely the shortest/fastest path.
- **Scoring Rules & Weights:**
  - **Initial Baseline Score:** `96`
  - **Hazard Influence Corridor:** Active non-haven report within `<= 450 m` of route:
    - **Severity Base Penalty:** `high = 18`, `medium = 11`, `low = 6`
    - **Category Risk Penalty:** `+4` extra for `crime`, `harassment`, or `accident` (`0` otherwise)
    - **Proximity Factor:** `1.15` if distance `<= 180 m`, else `0.90`
    - **Night Safety Multiplier (`nightMode === true`):** `1.35` applied to `lighting`, `crime`, and `harassment` incidents (`1.0` otherwise)
    - **Deducted Penalty:** `Math.round((severityPenalty + categoryPenalty) * proximityFactor * nightMultiplier)`
  - **Safe Haven Bonus:** `+3` per active `safe_haven` (e.g., 24x7 police outpost / CCTV hub) within `<= 550 m` of the route.
  - **Score Clamping:** Clamped to `[18, 98]`.
  - **Risk Tier Classification:**
    - `safetyScore >= 80` → `'safe'`
    - `55 <= safetyScore < 80` → `'moderate'`
    - `safetyScore < 55` → `'high_risk'`
  - **Ranking Comparator:** Sorts descending by `safetyScore`, breaking ties ascending by `durationSeconds`. Marks rank `0` as `recommended: true` (`"Safest Recommended Route"`).
- **Complexity:** `O(R * M * V)` where $R \le 3$ routes, $M$ = active reports, and $V$ = route vertices.

---

## 4. Alternate Corridor Perturbation, Offline Route Synthesis & Multi-Modal Travel Estimator

- **Location:** `src/services/mapService.ts` (`fetchCandidateRoutes`, `buildOffsetAlternate`, `buildSyntheticRoutes`, `estimateTravelModes`, `fetchWithTimeout`)
- **Purpose:** Guarantees SafeRoute always provides multiple route options with distance, duration, mode breakdowns, and ETA—even when OSRM is slow or offline.
- **Pipeline:**
  1. Queries OSRM (`router.project-osrm.org/route/v1/driving/...?alternatives=true`) bounded by a **`4000 ms` `AbortController` timeout** (`fetchWithTimeout`).
  2. **Single-Route Expansion:** If OSRM returns only `1` route, `buildOffsetAlternate(..., +1)` generates a secondary alternate corridor.
  3. **Sinusoidal Offset Perturbation (`buildOffsetAlternate`):** Shifts each intermediate vertex perpendicular to the origin-destination vector using a smooth bell curve:
     $$\text{offset}(i) = 0.14 \cdot \text{span} \cdot \sin\!\left(\pi \cdot \frac{i}{n - 1}\right) \cdot d, \quad d \in \{+1, -1\}$$
     Scales distance by `1.12×` and duration by `1.14×`.
  4. **Offline Synthetic Generator (`buildSyntheticRoutes`):** If OSRM fails or times out, interpolates `16` linear segments (`steps = 16`), applies a `1.22` urban road detour factor at `8.5 m/s` average speed (~`30.6 km/h`), and produces 3 routes (`offset +1`, `direct`, `offset -1`).
  5. **Multi-Modal Estimator (`estimateTravelModes`):**
     - **Cab / Car:** `max(60, driveDurationSeconds)`
     - **Two-Wheeler / Bike:** `max(60, round(driveSecs * 1.12))`
     - **Walking:** `max(60, round(distanceMeters / 1.35))` (`1.35 m/s` walking pace)
     - **Estimated Arrival (`etaClock`):** Current clock `+ driveSecs * 1000 ms`

---

## 5. Nearest Safe Haven Discovery

- **Location:** `src/services/mapService.ts` (`findNearestSafeHaven`)
- **Purpose:** Identifies the closest active safe haven (police booth, bright CCTV hub) from the traveler's current GPS position or route origin for one-tap emergency rerouting.
- **Logic:** Filters reports where `status === 'active' && category === 'safe_haven'`, computes `haversineMeters(origin, reportCoords)`, and maintains the running minimum pair `{ report, distanceMeters }`.
- **Complexity:** `O(M)` time, `O(1)` space.

---

## 6. Stationary Stop / Travel-Inactivity Auto-SOS Watchdog

- **Location:** `src/App.tsx` (`useEffect` active-trip monitor, `resetStationaryMonitor`, `triggerStationaryAutoAlert`)
- **Purpose:** Detects when a traveler on an active trip stops moving for too long (default `15` minutes; configurable `10 | 15 | 20 | 30` minutes) and automatically dispatches SOS alerts + notifies parents.
- **Parameters & State Machine:**
  1. **Live GPS Movement Filter:** `watchLiveLocation` compares each GPS fix against `lastMovedCoordsRef` via `haversineMeters`. Movement `>= 35 m` resets `lastMovedAtRef`, `stationarySeconds = 0`, and warning/trigger flags (filtering minor GPS jitter).
  2. **Throttled Live Trip Location Sync:** Writes live coordinates to Firestore/Demo trip storage at most once every `8,000 ms`.
  3. **1-Second Interval Watchdog:** Computes `elapsedSec = floor((now - lastMovedAtRef) / 1000)` when `autoAlertOnStop === true` and `activeTrip.status === 'active'`.
  4. **Pre-Alert Inactivity Warning (`thresholdSec - 60`):** Fires a 60-second advance local notification so the user can move or tap **"I'm Moving (Reset)"** to avoid false alarms.
  5. **Auto-SOS Dispatch (`elapsedSec >= stationaryMinutes * 60`):**
     - Triggers haptic vibration (`triggerSosHaptics`)
     - Reverse-geocodes current coordinates
     - Creates an `[Auto-Stationary SOS]` alert in Firestore (`triggerSosAlert`, which triggers Cloud Functions Email/SMS/WhatsApp)
     - Calls the primary parent/guardian contact (`placePhoneCall(currentGuardians[0].phone)`)
     - Opens the interactive emergency dispatch modal (`SMS`, `WhatsApp`, `Email`, `Call Parent`).

---

## 7. Web Audio API Dual-Frequency Emergency Siren Synthesis

- **Location:** `src/services/sirenService.ts` (`startEmergencySiren`, `stopEmergencySiren`)
- **Purpose:** Synthesizes an offline, zero-asset loud emergency deterrent siren on both Web and Android WebView using the native Web Audio API.
- **Signal Processing Parameters:**
  - **Waveform:** `sawtooth` oscillator (`OscillatorNode`) for high harmonic audibility
  - **Gain Envelope:** `GainNode` set to `0.22`
  - **Frequency Modulation Sweep:** Starts at `720 Hz`, then toggles every `320 ms` between `1120 Hz` (high) and `680 Hz` (low) using exponential smoothing `setTargetAtTime(..., audioCtx.currentTime, 0.06)`.
  - **Cleanup:** Safely clears `setInterval`, stops/disconnects oscillator & gain nodes, and closes `AudioContext` on stop or unmount.

---

## 8. Registration Auth-Suppression & Dual-Backend Timeout Sync

- **Location:** `src/services/dataService.ts` (`subscribeAuthUser`, `registerUser`, `signInUser`)
- **Purpose:** Prevents automatic redirect to the Dashboard immediately after account creation and provides resilient profile hydration.
- **Logic:**
  1. `registerUser` sets module guard `suppressAuthDuringRegistration = true` before calling `createUserWithEmailAndPassword`.
  2. While suppressed, `onAuthStateChanged` ignores non-null Firebase auth emissions so the Dashboard does not flash or mount.
  3. After saving `updateProfile` and creating `users/{uid}` in Firestore, `registerUser` executes `await signOut(auth)` and clears `suppressAuthDuringRegistration = false` in `finally`, returning control to `LoginScreen` with a confirmation banner so the user signs in explicitly.
  4. **Firestore Profile Sync Timeout:** On sign-in, `subscribeAuthUser` races `getDoc(users/{uid})` against a `3,500 ms` timeout (`Promise.race`), gracefully falling back to `fallbackProfile` if offline.
  5. **Dual Persistence Engine:** All CRUD/subscription functions seamlessly operate against Cloud Firestore when configured & signed in, or `localStorage` + observable listener sets (`notifyDemoListeners`) in Instant Demo Mode.

---

## 9. `O(1)` Streaming 100-VU Baseline Load Benchmark

- **Location:** `scripts/run-ci-suite.mjs` (`runLoadBenchmark`)
- **Purpose:** Simulates `100` concurrent virtual users continuously issuing HTTP requests for `60` seconds and reports RPS, Average/Min/Max latency, and Error Rate without overflowing V8 memory or call stack limits.
- **Logic:** Spawns `Promise.all` across `vus` async worker loops until `Date.now() >= startedAt + durationSec * 1000`, updating running scalar accumulators (`totalRequests`, `failedRequests`, `measuredCount`, `sumMs`, `minMs`, `maxMs`) in `O(1)` memory per request.
