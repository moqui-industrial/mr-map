# MR Map: initial design

Revision 5. Use the [offline release review](gaps.md) for the current gaps. See [product scope and acceptance](product.md) for the complete goal. The HEMP set in [`../hemp/`](../hemp/) holds the
requirements, the stories, and the overlap and gap analysis. This plan explains the set and gives the phases. Each
phase is one `Chisel feature` run (§9).

Revision 2 fixes the findings of a blind review on 2026-12-12 (verdict "pass with fixes"): live circle audiences
(§5.2), SOS delivery (§5.5), offline points (§5.4), the Android lifecycle (§5.6), on-device speech (§5.12, §5.13),
elevation and ODbL (§5.9, §5.10), permissions (§6), stronger checks (§8) and the phase order (§9).

Revision 3 fixes the second blind review (also "pass with fixes"): ongoing shares keep a rolling end so the schema and
the phone stay as they are (§5.1), circles take members only by accepted invite (§5.2), SOS is armed at setup with
its own contacts, the SMS role check and the no-signal path (§5.5), regions extend `OvertureRegion` (§5.8), ODbL
(§5.8), the speech model setup (§5.13), places keep their own coordinates (§5.7), and M1 and M9 are split (§9).

## 1. What it is

MR Map combines Organic Maps, Google Maps and Paralino in one MR Moqui app. One map serves
discovery, offline travel, location history and private sharing. The [product plan](product.md)
defines shared interactions, acceptance scenarios and work beyond the original phases.

**The trust bar.** The person who uses this app can be lost, hungry or afraid when they need it. So:

- Every answer shows its age and its confidence. A position shows when it was taken and how accurate it is. A route
  shows the data release it came from. An address match shows "exact", "street", "postal area" or "not found".
- Nothing fails without a word. When a route, a search or a share cannot be done, the app says so and gives the next
  thing to try: another profile, the postal area, `geo:` to the phone's other map app, or a call.
- Downloaded regions work with no network. Offline is the normal case for routing, search, voice commands and SOS, not
  a fallback.
- A point taken with no network is kept on the phone and sent later. History and an SOS trail have no holes from a
  lost signal.
- No phase is done until its checks in §8 pass against real data and on a real phone.

## 2. Sources

| Source | What we take | What we do not take |
| --- | --- | --- |
| [Paralino](https://paralino.com/) ([app source, AGPL-3.0](https://github.com/paralino/paralino)) | The feature set: private groups with live location, location history, place alerts (arrive and leave), low battery alerts, device status, privacy zones, approximate location, several devices for one person, end-to-end encryption, Google-free Android (AOSP `LocationManager`, UnifiedPush) | Its code, names, look and server. Its server is closed and its apps are AGPL, so we read no code. Our design comes from the feature list and from the framework that is already built. |
| [Google Maps](https://support.google.com/maps/?hl=en) | Place discovery, directions, traffic, transit, saved trips, imagery and community contributions | Proprietary data and branding |
| [Organic Maps](https://organicmaps.app/) | The offline model: a fixed catalog of regions (countries, split into states or provinces when large), downloaded on demand and updated together; offline search; offline routing for car, pedestrian and bicycle that crosses region borders; elevation for walks | Its code, its MWM file format and its look |
| [Overture Maps](https://docs.overturemaps.org/) | Transportation (segments, connectors, access restrictions, speed limits, prohibited transitions), addresses, places, buildings, base, divisions (region borders) | Nothing at query time: every read is local (Maps-Overture §3) |
| HEMP, D. E. Jones, 2013, and [Dev-HEMP](../../../../../plans/Dev-HEMP.md) | The process and the `hemp/` file set: requirements, overlap and gap, UI design, technical design, implementation, review | |
| An existing app on this server | The connection only: the phone runs the MR Moqui APK, which shows server pages; a component mounted in `apps.xml` shows in the app drawer with no APK change | Its data model and its screens |

**Where the HEMP process is now.** M0 did the book's first two activities: requirements (business case, actors,
requirement statements, stories, experience stories) and the overlap and gap descriptions. Each phase in §9 then does
the rest for its stories: screen outlines, data statements and the data model, process outlines, system interfaces,
the screens and services, test scenarios, and the implementation review.

## 3. The connection

| Part | Where | What |
| --- | --- | --- |
| Phone | The MR Moqui Android app (Tauri WebView, `crates/moqui-mobile`), the direct-download build | Shows server pages. Runs the framework's `LocationShareService` (a foreground service of type `location`). Holds downloaded map packages and serves them to the bundled offline Maps screen. The direct-download build has `tauri-plugin-sim-sms` (feature `sim-sms`), which SOS uses (§5.5). |
| Server | An MR Moqui instance with `mr-mantle` and `mr-map` | Entities, services and screens. MR Map mounts under `apps.xml` as **Map**, so it shows in the app drawer. |
| Push | `/notws` and the framework's push (FCM or UnifiedPush) | Position updates to viewers, alerts, SOS |
| Release | The existing signed-APK release path (build, signed-in test as the release gate, then publish to Obtainium) | A new APK is needed for framework work in the app: the offline queue, the Android lifecycle, offline routing, navigation, offline voice. Each such phase ends with a release (§9). |

## 4. What exists (the overlap)

Read on `origin/master` of mr-moqui, 2026-12-12. Each row is an overlap in [`../hemp/analysis/`](../hemp/analysis/).

| Need | Built | Where |
| --- | --- | --- |
| Live location to people I choose | Yes, with an end at most 24 h after the start (`location@max-share-hours`) | `moqui.maps.LocationShare`, `LocationShareAudience`, `LocationLatest`, `LocationServices.xml`, [Maps guide › Live location](../../../../../docs/tools/Maps.md#live-location) |
| A trail | Only when chosen for a share; the owner can extend a share within the 24 h limit. A trail is kept for the whole life of the share, and at most `location@trail-max-days` (30) after the share ends | `LocationTrailPoint` |
| Exact or approximate | Yes (about 1 km grid, with hysteresis) | `precisionEnumId` |
| Android in the background | A foreground service that starts only while the app is in front, and only for a share. No `ACCESS_BACKGROUND_LOCATION`, no restart after a reboot | `LocationShareService.kt`, `LocationShare.kt` |
| Sending points | The phone keeps only the newest point not yet sent; the server refuses a point older than the latest | `crates/moqui-client/src/location.rs`, `report#Position` |
| Live location in a chat room | Yes, unencrypted rooms only. The audience is a snapshot of the room's users at the start: a person who joins later is not added; one who leaves by themselves stays until the owner takes them out | `ChatLocationServices.xml` `send#LiveLocation` |
| Audience change on the phone | When the audience grows, the phone pauses the share until the owner confirms in the app | `audienceVersion`, `LocationShare.kt` |
| Groups with members | Chat rooms | `moqui.chat.ChatRoom` (`roomTypeEnumId`), `ChatRoomMember` |
| Emergency contact, friend | Relationship types. Mantle's emergency contact is a separate Person with a name and a phone number (phone required), no email and no account | Mantle `PartyRelationship` `PrtEmergencyContact`, `PrtFriend`, `PeopleServices.store#EmergencyContact` |
| SMS from the phone | In the direct-download APK only | `tauri-plugin-sim-sms` |
| Map, tiles, styles | OpenLayers, PMTiles, Protomaps styles | Tools Maps app |
| Offline map packages | Per-owner box, basemap + places + addresses + postal codes | `MapPackage`, [Maps-Offline](../../../../../plans/archive/Maps-Offline.md) |
| Address search | Overture addresses as a local geocoder, regional | `OvertureAddress`, [Maps › Overture addresses](../../../../../docs/tools/Maps.md#overture-addresses) |
| Places search | Overture places, regional | `OverturePlace` |
| Elevation | **None.** The COG reader reads a file's header only, never its tiles | `moqui-lib` `geo/tiff.rs` |
| Speech | Device first: the Android app's own `speech_transcribe` and `speech_speak`; then the server's bound models; the browser's speech last and off by default | `WebrootSpeech.js`, `org.moqui.call.SpeechServices` |
| Assistant | Assist with tools, run by a server-side model (needs the network) | [docs/ai/Assist.md](../../../../../docs/ai/Assist.md) |

## 5. The gaps and their design

Each gap is a gap item in [`../hemp/analysis/`](../hemp/analysis/). Framework work goes to mr-moqui as a generic
capability. App work goes in this component.

### 5.1 Ongoing sharing (framework)

Gap: every share ends within 24 hours. A Paralino group shares until a member stops.

- New opt-in setting `location@allow-ongoing` (default `false`). When true, `create#Share` takes `ongoing=true`.
- **A rolling end, not a missing end.** An ongoing share keeps a real `thruDate`, never more than
  `location@max-share-hours` ahead. The server moves it forward: in the answer to each report when less than half of
  the window is left, and in the hourly `clean#LocationShares` for an ongoing share whose phone did not report. The
  answer carries the new `thruDate`, and the phone's `Reporter` takes it. So `thruDate` stays `not-null`, its index
  stays, and the 46 `thruDate` uses in `LocationShares.js`, the phone's check (`moqui-mobile` `location.rs`, at most
  8 days ahead), `LocationShare.kt` and `ChatLocation.js` stay as they are. Only the owner's Stop, a revoke or the
  setting turned off ends it.
- A spec covers: the end moves on a report; the end moves with no report; Stop ends it at once; turning the setting
  off ends every ongoing share at its current end.
- Rules that stay: only the owner starts a share, on a device they hold. The app bar chip always shows it. The
  Android notification stays for as long as the service runs. No other reader, not ADMIN.
- New rule: every `location@ongoing-reminder-days` (30) the owner gets a notice that lists each ongoing share and its
  audience, with Stop beside each one.
- MR Map's `MoquiConf.xml` sets `allow-ongoing="true"`.

### 5.2 Circles with a live audience (framework + app)

Gap: a chat room share's audience is a snapshot. A Paralino group's audience is its members as they change.

- **Framework:** a new audience type `LsaChatRoom`. Its readers are the room's current members, read at each read
  and each push. This is unlike a group audience, which is a snapshot (`LocationShareAudienceMember`) so that a
  membership written by anyone else adds no one. The owner chooses it once, as "this circle, as its members change".
- **Only one way in.** Because the audience is live, a member may enter a `CrtCircle` room only through MR Map's
  invite-and-accept service: an invite by a member, accepted by the invited person. An EECA on `ChatRoomMember`
  refuses every other write for a `CrtCircle` room (bridges, ADMIN tools, imports, other chat services). A spec covers
  each write path. A circle has at most `location@max-audience` (50) members.
- **Joining.** When a person joins, every sharer of the circle gets a notice ("Sam joined Family and now sees your
  location"), with Pause and Leave. The share does not pause on the phone, because the owner chose a live audience
  whose only way in is an accepted invite. This replaces the `audienceVersion` pause for `LsaChatRoom` only; every
  other audience type keeps it.
- **Leaving.** A member who leaves, is removed, or is blocked stops seeing the circle at the next read, and gets no more
  pushes. Their own share with the circle ends at once.
- **App:** a circle is a `ChatRoom` of a new type `CrtCircle`, unencrypted until §5.14. Each member who joins chooses
  to share with it: one ongoing `LocationShare` with one `LsaChatRoom` audience row. Precision is per member and per
  circle.
- `Circles` opens People on the shared map. Show member markers, age, accuracy and permitted battery details.
  Keep the active route visible. Offer Share, Pause and Invite in the same panel.

### 5.3 Location history (framework + app)

Gap: a trail needs a share with an audience, and it is kept at most 30 days after the share ends.

- Framework: a share may have no audience (a **history share**). It is ongoing (§5.1) and keeps a trail. Its points
  are kept `trailKeepDays` back from now, up to a new setting `location@history-max-days` (default 30; MR Map sets
  3650). Only the owner reads it. Delete a day, a range or all, at once.
- App: the **Timeline** screen. A day on the map, with stops (places where I stayed more than 5 minutes) and moves
  between them, distance and time. **Trips** (Paralino's travel tracking) are the moves away from home over several
  days, with their countries and distance. Stops and trips are computed when read, not stored, so a deleted point
  leaves no trace.

### 5.4 Points taken offline (framework)

Gap: the phone keeps only the newest unsent point, and the server refuses an older one. With no signal on a hike, the
history and the SOS trail have a hole.

- On the phone: for a share that keeps a trail (history and SOS), `moqui-client` keeps a queue of unsent points in the
  per-account store, bounded by `location@offline-queue-days` (7) and a count (100,000). Live-only shares keep the
  newest point as today.
- On the server: `report#Positions` takes a batch of points in any order for a share that keeps a trail. It writes
  each to `LocationTrailPoint` and moves `LocationLatest` only when a point is newer. Each point has its own range,
  accuracy and future-date checks; one bad point is reported and the rest are kept. The batch counts once against
  `min-interval-seconds`, not once per point, and has its own size limit (1,000 points a call).
- The circle map shows the newest point with its age, so a late batch never looks like a new position.

### 5.5 SOS (app, with the framework audience)

- **SOS contacts are MR Map's own list.** Mantle's `store#EmergencyContact` is for employees (HR scope,
  `allow-remote="false"`, at most 5), so MR Map has `store#SosContact`: a `PartyRelationship` `PrtEmergencyContact`
  from the person's own Party to a contact Party with a required phone number (`TelecomNumber`). A contact who accepts
  an invite is linked to their `UserAccount`'s Party, and then also gets pushes.
- **SOS is armed at setup, so it works with no data.** When the person saves their contacts, the server makes the SOS
  share in an armed state (no position, no reader yet) with its guest link. The phone keeps the link's token in the
  per-account store, the only copy besides the digest on the server.
- One action on every MR Map screen and in the Android notification: **SOS**. The person can cancel it for a few
  seconds before it sends.
- Starting it activates the armed share: exact, keeping its trail, with an audience row for each linked contact and
  one `LsaChatRoom` row for each circle. One share keeps it inside `max-active-shares` and its one guest link
  (`ONE_LINK`). With no data, the phone queues the start and the points (§5.4), and the server activates the share
  when they arrive. Until then the guest page says "waiting for the first position".
- **Every contact gets a text message** with the position, its accuracy, its time, a `geo:` link and the guest link,
  so the text alone is enough. The app sends it with `tauri-plugin-sim-sms` when MR Moqui holds the default SMS app
  role on the phone. SOS setup checks the role and says what it means; without it, the app opens the SMS composer
  with the text and the person taps Send. (M4 checks whether sending needs the role.)
- **Server delivery is checked, not assumed.** If the server does not confirm the SOS within 10 seconds (no data,
  server down or slow), the phone sends the texts anyway and keeps trying the server.
- **No cell signal at all.** Texts are queued and retried, and the screen shows each one as "not sent yet" until it
  goes. The screen says that the emergency call below uses any carrier's network.
- **Call.** The SOS screen has a button that dials the local emergency number through the phone's dialer.
- New updates go to the contacts with each new point of the trail (§5.4) until the owner ends the SOS. It ends only by
  the owner's act.
- An `mr.map.SosEvent` records the start, the end, the share, and who was told by which channel and when.

### 5.6 The Android lifecycle (framework)

Gap: the location service starts only while the app is in front, and only for a share. It does not come back after a
reboot, and nothing measures its battery use.

- **Permission.** MR Map asks for `ACCESS_BACKGROUND_LOCATION` once, with its own explanation, when the person turns
  on history or an ongoing share. Without it the app says what will not work (no restart after a reboot, no history
  while the app is closed).
- **Restart.** A `BOOT_COMPLETED` receiver restarts the service for each ongoing share and the history share, with
  the notification, when the permission is given.
- **Battery.** The interval adapts to motion: a few seconds while navigating, 15 to 60 seconds while moving, one point
  every few minutes while still. AOSP has no activity recognition (that is Google Play services), so motion comes from
  the fixes' speed and displacement, and the significant-motion sensor wakes the service from still. Target: at most
  4 % of the battery a day for one ongoing share with history.
- **Doze and makers' battery killers.** The app asks to be left out of battery optimization, and Settings shows the
  steps for the phone's maker when the service was killed.
- **Low battery.** The phone reports the battery level with each point, and at 15 % the circles get a low battery
  alert (Paralino's "low battery alerts").

### 5.7 Places, alerts and privacy zones (app)

- A **place** is a saved point and radius in a circle (Home, School, Work). New entity `mr.map.CirclePlace` (circle
  room, name, latitude, longitude, radius in metres). It does not use `moqui.basic.GeoPoint`, which is a cached
  configuration entity, not a home for private places.
- An **alert** is a member's choice: "tell me when Sam arrives at or leaves School", or "when Sam's battery is low".
  New entity `mr.map.PlaceAlert`. A SECA on `report#Position` and `report#Positions` compares the new position with the
  last state per member and place (`mr.map.PlacePresence`) and sends the notice. Hysteresis: arrive inside `radius`,
  leave outside `radius + max(50 m, accuracy)`.
- A **check-in** is a one-use alert: "tell these people once when I arrive".
- A **privacy zone** is the owner's own point and radius where the position sent to circles is replaced, by the
  owner's choice, by an approximate position, by "at <zone name>", or by nothing. Applied on the server before
  `LocationLatest` is written for circle shares, never for SOS.
- Per circle, the owner can hide their speed and battery level (Paralino has both).

### 5.8 Regions like Organic Maps (framework)

Gap: a package today is one owner's box with a size limit, and an Overture import is at most 2,500 km².

- A **region catalog** from Overture divisions: countries, and for large countries their states or provinces. It
  extends the existing entities rather than adding new ones: `moqui.maps.OvertureRegion` gains the division id, the
  parent region and a catalog flag (catalog regions are outside `maps@overture-max-area`), and `MapPackage` gains a
  region id and a shared flag. Seed data holds the list and each region's border. A region is built once on the server
  and shared by every user who downloads it. Today's per-owner packages stay for custom boxes.
- A region package holds: the basemap extract, buildings, addresses, places, postal codes, the routing graph (§5.10)
  and the elevation tiles (§5.9). Each member names its source release and license.
- Imports stream into files, not database rows, so a state-sized region fits in a bounded amount of memory. The
  2,500 km² limit applies only to row imports.
- The app's **Regions** list: download, update (all regions to one release together), delete, and the size before the
  download.
- **ODbL.** Overture transportation and buildings are ODbL. The routing graph and the building tiles are derived
  databases. Every map screen and the navigation screen show "© OpenStreetMap contributors, Overture Maps Foundation".
  Anyone who can sign up can download a package, so a package is a public use of the derived database. Each package
  is therefore offered under ODbL, and the Regions screen links to how it was made: the source release, the graph
  build's version and its code.

### 5.9 Elevation (framework)

Gap: there is no elevation data and no code that reads a raster's values.

- Source: a public 30 m digital elevation model in Cloud Optimized GeoTIFF form (for example Copernicus GLO-30). The
  phase that builds it checks the license and the attribution text before any import, and records them as
  Maps-Overture records its themes.
- Code: read a COG's tiles for the region's box (the header reader exists), cut them into the region package as
  elevation tiles, and sample a height at a point. The graph build (§5.10) uses it for climb, and the hike screen for
  the profile.

### 5.10 Routing (framework)

Gap: no routing exists ("Routing" is in Maps' Future-Plans).

- New crate `moqui-route` in mr-moqui. Pure Rust, no C. It builds on both the server and the phone (it goes into
  `moqui-client`, so the APK routes offline).
- **Graph build**, on the server per region: Overture `segment` and `connector` rows to a compact edge-based graph
  (an edge per segment part between connectors, so turn prohibitions are edge pairs). Each edge carries class, access
  by mode, one-way by mode, speed limit, surface, length and climb. Border connectors are kept with their ids, so the
  same connector is in both regions.
- **Profiles**: `car`, `foot`, `hike` (paths, tracks and steps preferred, climb counted), `bicycle`. Each is a table
  of costs by class and surface, not code. Where Overture has no trail difficulty or no access value, the route says so
  as a warning.
- **Search**: A* on the graphs of the regions the route needs, joined at their shared border connectors, as Organic
  Maps routes across its regions. Inside a region, landmarks (ALT) speed it up; across regions, the heuristic is the
  straight-line distance at the profile's top speed, which stays correct. Contraction hierarchies only if §8's timing
  check fails.
- **Answer**: the path, distance, duration, climb and descent, and the maneuvers (turn, name, distance), plus the data
  release and the warnings.
- Server service `org.moqui.maps.RouteServices.find#Route` and the same function as a host command on the phone.

### 5.11 Search (framework)

Addresses and places from the region package on the phone, from `OvertureAddress` and `OverturePlace` on the server.
Each result has its match level (§1). Postal area last. This comes before navigation (§9), because a route needs a
destination.

### 5.12 Navigation (framework + app)

Turn-by-turn on the map: the next maneuver, the distance to it, the arrival time. Turns are spoken by the Android
service itself through the phone's own text to speech, so they work with the screen off and with no network. The page
uses the device-first speech path of `WebrootSpeech.js`. A new route when the person leaves the route by more than
40 m for 3 fixes.

### 5.13 Voice assistant (app)

- **Offline commands** with no model: a fixed grammar for "SOS", "where is <person>", "route to <place> by
  <car | foot | hike | bicycle>", "find <place>", "share my location with <circle>" and "stop sharing". Speech in by
  the phone's own `speech_transcribe`, speech out by `speech_speak`, while the app is in front. These work on a trail
  with no signal.
- **The speech model is set up before it is needed.** The on-device model downloads only after the person agrees
  (`moqui-client-tauri` `speech.rs`). MR Map asks once at setup, and the Regions screen offers it with the first
  region download. A check runs voice on a fresh install.
- **Open questions** go to an MR Map Assist profile when online, with tools that call the app's own services. Its
  answers carry age and confidence as every answer does.
- Every command that acts (share, route, SOS) is said back and needs a "yes" before it runs, except SOS, which has its
  own cancel time (§5.5).

### 5.14 End-to-end encryption (framework, later)

Paralino encrypts positions end to end. Today live location works only in unencrypted rooms, and sealing each
report to the room's device keys is in Future-Plans. MR Map schedules this in M12. Until then the
screens say that the server can read positions.

## 6. Permissions and access

From Practices-App-Dev §3: access is checked in the services, from permissions, and restricted values stay on the
server.

| Permission | Grants | Group (setup data) |
| --- | --- | --- |
| `MR_MAP_VIEW` | Open MR Map; see one's own circles, history, places and SOS | `MR_MAP_USER`, given to every user who signs up |
| `MR_MAP_ADMIN` | The region catalog and imports | `MR_MAP_ADMIN` |

- Circles: a service reads a circle only for a current member (`ChatRoomMember` now). Places and alerts follow the
  circle.
- History and SOS: only the owner. No permission, ADMIN included, reads another person's history, shares or SOS
  (the Location-Sharing rule "No other reader").
- Specs cover each refusal: a non-member, a member who left, ADMIN.

## 7. Data model

Existing entities first. New entities only where §5 names them. Each phase writes its data statements in
`hemp/data-statement/` before it adds entities.

| Concept | Entity |
| --- | --- |
| Person, contact | Mantle `Party`, `Person`, `PartyRelationship` (`PrtEmergencyContact`, `PrtFriend`), `TelecomNumber` |
| Circle and members | `moqui.chat.ChatRoom` (new type `CrtCircle`), `ChatRoomMember` |
| A share, its audience, the latest position, the trail | `moqui.maps.LocationShare`, `LocationShareAudience` (new type `LsaChatRoom`), `LocationLatest`, `LocationTrailPoint` |
| Device | `moqui.security.UserLoginKey` |
| Point | `moqui.basic.GeoPoint` |
| SOS contact | Mantle `PartyRelationship` `PrtEmergencyContact`, with `TelecomNumber`; MR Map's `store#SosContact` |
| Circle place | new `mr.map.CirclePlace` (its own latitude and longitude) |
| Alert | new `mr.map.PlaceAlert` |
| Presence state | new `mr.map.PlacePresence` |
| Privacy zone | new `mr.map.PrivacyZone` (its own latitude and longitude) |
| SOS event | new `mr.map.SosEvent` |
| Region | `moqui.maps.OvertureRegion` and `MapPackage`, extended (framework) |

## 8. Checks (the trust bar in numbers)

These run before a phase is called done. Unit and spec checks stay fast. The long ones (the 24 h battery run, the
2 h airplane-mode run, the reference route sets, the field tests) are marked slow and run only with the person's
permission: at the end of each phase, the Chisel run asks for it once and names the checks it needs. The reference
router runs in a lab container within the memory limit (2 GB); if a state's graph does not fit, the run uses a
smaller region and says so.

| Check | Pass |
| --- | --- |
| Car routes against a reference | 500 random origin and destination pairs in one region, routed by `moqui-route` and by GraphHopper on the OSM extract of the same date. A route is found whenever the reference finds one. No route uses a one-way road the wrong way, a road closed to the mode, or a prohibited turn. Duration within 15 % and distance within 10 % of the reference for 95 % of pairs. |
| Foot and hike routes | 200 pairs between trailheads and summits or lakes. No route uses a road closed to walkers. Where the reference route is on footways, paths or tracks, at least 90 % of ours is too. Climb within 15 % of the reference. Every route with a segment of unknown access or difficulty shows the warning. |
| Across regions | 50 car and 20 hike routes that cross a region border give the same result as on a single merged graph |
| Route speed on the phone | A 100 km car route in a state-sized region in under 2 s on a mid-range Android phone, offline |
| Address search | 1,000 addresses that are not from Overture's address sources for the region (field-checked addresses, or a county's address points that Overture does not list as a source): 95 % found within 50 m; every miss says its match level |
| Sharing | The LL7 walk plus: a new circle member sees everyone after one read; a member who leaves sees nobody after one read; an ongoing share survives a phone restart; a reminder at 30 days |
| Offline points | 2 hours in airplane mode while moving, then the network back: every point reaches the trail, in order, and the circle map shows the newest point with its true age |
| Battery | One ongoing share with history for 24 h on a mid-range phone: at most 4 % of the battery, and no gap longer than the interval while the app is closed |
| Place alerts | Simulated tracks that cross a place border 100 times give 100 alerts and no extra ones from GPS jitter |
| SOS | With the server reachable: every linked contact gets a push, and every contact gets a text, within 10 s. With the server down or no data: the texts go within 15 s, and the share activates with its queued points when the data comes back. With no cell signal: every text shows "not sent yet" and goes within 30 s of the signal coming back. Without the default SMS role: the composer opens with the full text. The cancel time works. |
| Ongoing shares | A share's end moves on reports and with no reports for 48 h; Stop ends it at once; turning the setting off ends it |
| Circle entry | Every write path to a circle's members other than an accepted invite is refused |
| Voice offline | On a fresh install with the model set up: each offline command, spoken 20 times in airplane mode, is understood at least 18 times and never runs the wrong action |
| Field test | At M4 (SOS) and at M9b (navigation): the person drives one route and walks one trail with the phone in airplane mode. Recorded in `plans/field-tests.md`. |

## 9. Phases

Require a disconnected cold start for every release. Prioritize regional data and routing before a navigation release.
Treat shared map controls, package search and dictation as partial work until their device scenarios pass.

Each phase is one `Chisel feature` request with the text in the table. A phase starts after the one before it passes
§8. Framework work goes to mr-moqui as a generic PR; app work is committed here. A phase marked "release" ends with a
signed APK through the release path (§3).

| Phase | Chisel feature request | Where |
| --- | --- | --- |
| M0 | (done) The component, this plan and the HEMP set | mr-map |
| M1a | Ongoing location shares with a rolling end as an opt-in framework setting, and a live chat-room audience type whose rooms take members only by accepted invite | mr-moqui |
| M1b | Circles in MR Map: CrtCircle rooms, invite and accept, the circle map, Share or Pause, permissions | mr-map |
| M2 | The Android lifecycle for ongoing shares: background permission, restart after reboot, adaptive interval, battery level and low battery alerts (release) | mr-moqui, mr-map |
| M3 | Location history: history shares, the offline point queue and batch reports, and the Timeline screen (release) | mr-moqui, mr-map |
| M4 | SOS: MR Map's contacts, the armed share, texts by the phone with the SMS role check, the server-down and no-signal paths, the emergency call; field test | mr-map |
| M5 | Circle places, arrive and leave alerts, check-ins, and privacy zones | mr-map |
| M6a | A region catalog from Overture divisions and shared region packages | mr-moqui |
| M6b | Streaming Overture imports for state-sized regions, with transportation, and the ODbL attribution | mr-moqui |
| M6c | Elevation: COG tile reads, elevation tiles in the package, height sampling | mr-moqui |
| M7a | The `moqui-route` crate: the graph build from Overture transportation, with border connectors | mr-moqui |
| M7b | Car, foot, hike and bicycle profiles, A* with landmarks and across regions, `find#Route` | mr-moqui |
| M7c | The reference harness: GraphHopper in a lab container, the car, hike and cross-region checks of §8 | mr-moqui |
| M8 | Offline address and place search with match levels | mr-moqui |
| M9a | Offline routing on the phone: `moqui-route` in `moqui-client`, the region graphs from the package, `find#Route` as a host command (release) | mr-moqui |
| M9b | Turn-by-turn navigation with native spoken turns and re-routing, in MR Map's screens (release); field test | mr-moqui, mr-map |
| M10 | The voice assistant: offline commands, then the online Assist profile (release) | mr-moqui, mr-map |
| M11 | Complete the feature comparison in [product.md](product.md). Create a HEMP story and a Chisel feature for each uncovered capability. | mr-map |
| M12 | End-to-end encrypted positions (§5.14), device changes and revocation | mr-moqui, mr-map |
| M13 | Review every story and the combined journeys in [product.md](product.md). Record gaps in `hemp/review/`. | mr-map |

## 10. Open questions

1. The first region to import for real use and the field tests (it decides the server's disk and the import time).
2. Whether the server copy of the history (§5.3) is acceptable before end-to-end encryption, or history stays on the
   phone until §5.14.
3. GraphHopper as the reference router needs Java in a lab container for the §8 checks only. It ships nowhere.
4. Whether mr-map is published as a public repository. If it is, it keeps no names of private apps.
