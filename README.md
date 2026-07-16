# Nyumban Field Inspection App, Emmanuel Lubwama Assessment

A React Native / Expo app for real-estate field agents to browse properties and complete inspections **offline-first**, syncing to the Nyumban API when a connection is available.

**Android build:** [expo.dev build](https://expo.dev/accounts/emmanuel-lubwama/projects/Nyumban/builds/d9c893dc-d399-429d-9122-2b59e6e7fcab) internal distribution APK. It's ~110MB because it's a universal build (all four ABIs, uncompressed) for direct install rather than a Play Store `.aab`, which would ship a much smaller device-specific APK.

**Demo:** [screen recording](https://asset.cloudinary.com/defwpf8pf/a9a5076ca9476f23a728d0317c7069ec)

https://github.com/user-attachments/assets/0a3e6589-a9d1-41c5-9d87-735dcd97b3ad



## How to run it

Requires the assessment key issued by email.

1. Install dependencies:
   ```bash
   bun install
   ```
2. Create a `.env` file in the project root:
   ```
   EXPO_PUBLIC_ASSESSMENT_KEY=<your assessment key>
   ```
3. Run on a connected Android device/emulator:
   ```bash
   npx expo run:android
   ```
   A development build is required because the app is already using native modules (`expo-sqlite`, `expo-secure-store`, `expo-file-system`'s upload APIs) that Expo Go doesn't support.

## Decisions — the forks in the road

**Offline write path: a local outbox, not optimistic-then-rollback.** An inspection is a row in SQLite from the moment "Start inspection" is tapped, moving through explicit states (`draft → pending_sync → syncing → synced`, with `conflict`/`failed` branches) driven by a sync engine, not an in-memory object that only touches disk once "done." It's the only design I trust to survive an app kill mid-inspection or a dead zone mid-sync. `Idempotency-Key` per inspection follows from the same worry.

**Zustand over Redux.** I've built Redux apps before; chose Zustand because shared state here (session, sync status) needs reading from _outside_ React too the sync engine and the API client's token refresh aren't components.

**Dark mode: Just something I decided to add with time just so things are soft on the eyes, and because its comes out of the box since I used Nativewind for styling.**

**Filters as a bottom sheet, not a modal or static buttons on the screen.** Chose `@gorhom/bottom-sheet` over a plain `Modal` for Home's filters, for more native gesture/dismiss behavior.

**Casing and chaos, handled at the edges.** Every API module has an explicit `Raw*` wire type + a `normalize()` function, so the rest of the app only ever sees one consistent camelCase shape no matter what a given endpoint actually returns. `429`s sleep for the server's exact `Retry-After`; `500`s retry only for `GET`s or `POST`s carrying an `Idempotency-Key`, since a bare `POST` retry can't be safely repeated once the write may have already landed.

## What I didn't build (and what it would take)

- **No automated tests.** Prioritized verifying real offline/sync/chaos behavior against the live API over a test suite. I'd start with the sync engine's state transitions and the `normalize()` functions highest-risk pure logic, most likely to silently regress.
- **No profiling of the ~5,000-property list at full scale under throttled network** performed fine in hands-on device testing, but not specifically stress-tested under a throttled connection mid-fetch.

## Known bugs

- **Not exhaustively tested:** a multi-photo upload interrupted mid-batch by a dropped connection, and behavior right at the ~200-photo account cap.

Tested throughout on a physical Android device (via `adb`/`logcat`/direct SQLite inspection), offline creation, app-kill durability, reconnect-triggered sync, a live conflict/retry cycle, and a real end-to-end photo upload + submission against the live API.
