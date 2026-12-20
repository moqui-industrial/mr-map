# Android release and offline acceptance

Finish with an APK that a traveler can install and update through Obtainium.
The release evidence must include an actual update on a device.

## Build and verify

Use the component directory. Keep the signing key outside the checkout.
The ARM64 and x86-64 application ID is `org.moqui.map`.
Use the same ID and certificate for later releases. The app opens the local map without sign-in. People and account sign-in stay on that map.

1. Configure [Android release signing](../../../../../crates/moqui-mobile/README.md) in the build environment.
2. Set `MAP_CERT_SHA256` to the trusted release certificate fingerprint from the signing record.
3. Run `android/build 0.1.0` for the first candidate. Choose a higher version for each update.
4. Locate the release APK under `crates/moqui-mobile/gen/android/app/build/outputs/apk` in the framework checkout.
5. Verify the candidate before distributing it.

```sh
android/verify --certificate "$MAP_CERT_SHA256" --first-release "$candidate"
# For each subsequent release, use the APK from the previous distribution.
android/verify --certificate "$MAP_CERT_SHA256" --previous "$previous" "$candidate"
```

Use the approved GitHub repository URL in Obtainium. Verify that the phone can download the published APK. Keep the source URL stable.
Record the release tag, package ID, version name, version code, signer and APK hash.
Keep all credentials and personal location data out of the release.

## Bundled region

Start in an empty cache directory outside the checkout. Set `app` to the component directory.
Use Python with requests, pyarrow, pyproj and shapely. Keep each release in its own cache.

```sh
python "$app/android/regions/extract.py" base/water base/land_use transportation/segment addresses/address places/place buildings/building
python "$app/android/regions/pack.py" florence.json
cmp florence.json "$app/android/offline/florence.json"
```

Check the matching data notices in `android/offline/credits.txt` before changing the extract.
The starter includes Florence and three small US transport extracts. Keep Boston data out of the APK pending redistribution review.

## Prepare another area

Use a new empty cache directory for each region and release.
Copy an example from `android/regions/examples` to `region.json`.
Choose a name, data credits and a box in west, south, east, north order.
Use decimal degrees. Split regions at the antimeridian and keep each side below 25 km.
The client accepts a file up to 32 MiB. Dense cities may require much smaller areas.

```sh
cp "$app/android/regions/examples/utah.json" region.json
python "$app/android/regions/extract.py" transportation/segment addresses/address places/place base/water base/land_use
python "$app/android/regions/pack.py" utah-walk.json
```

The US examples include public-domain US DOT National Address Database records through Overture.
Set `networkOnly` to true and `includeAddresses` to false for a street-only file.
For other countries, review each source and supply the relevant credits.
Disable the US-specific `includeAddresses` check only after reviewing the replacement dataset.
With `networkOnly` false, the compiler includes all available layers from the area cache.
Review the data sources and their terms before distributing a file.
The [linear referencing method](https://docs.overturemaps.org/guides/transportation/linear-referencing/) uses WGS84 distances.
Transfer the JSON file once. Use **Maps → Map settings → Import file**. Switch regions under **Maps**.
The device remembers the selected file and replaces an existing file with matching bounds.
A route cannot cross into another region.

The bundled English cues were generated using Piper with en_US-lessac-medium.
Run `python android/regions/voice.py MODEL.onnx android/offline/voice.json` with piper-tts to regenerate the audio.

## Device acceptance

1. Add the approved release source in Obtainium. Install the first signed APK through it.
2. Sign in. Verify that the app opens the map. Download the first region. Check the two bundled speech models before signing in.
3. Disable all networking. Restart the phone. Search the installed map and save a point.
4. Reconnect. Check that the point syncs once. Let Obtainium discover and install the next release.
5. Disable networking again. Reopen the app. Check account identity and the existing map without another download.
6. Verify the saved point, local speech search and [offline trip](gaps.md). Record any missing data as a failure.

## Overture checks

Use [the framework plan](../../../../../plans/archive/Maps-Overture.md) and its [open acceptance tests](../../../../../plans/Testing-Needed.md#maps).
Use one pinned Overture release per run. Record its date, licenses and import counts. Review licenses before redistribution.

| Order | Region and bounds in west, south, east, north order | Expected checks |
| --- | --- | --- |
| 1 | Central Florence, Italy · 11.245, 43.765, 11.265, 43.780 | Import places, buildings and addresses. Verify Via dei Fossi 51. Preserve ambiguity for Via Maggio 15. Label Via dei Fossi 999 as an estimate. |
| 2 | Back Bay, Boston · -71.090, 42.345, -71.075, 42.355 | Verify 52 Hemenway St, MA 02115 and 373 Commonwealth Ave Apt 503. Reject a false exact match for 1 Nowhere Street. |

The framework checks remove their test regions. Build persistent packages separately with licensed street tiles and Overture data.
Repeat the searches on the disconnected device. Check storage and memory on a larger package before release.

## Offline retail search

The bundled directory supplements Overture Places for supported store chains.
Search a brand, a brand with a city, or a branch name with its brand.
Without a city or branch, results cover up to 250 km from the map center.
Search this area limits results to the viewport. Distances are straight-line estimates.

To refresh the directory, download the [AllThePlaces output archive](https://www.alltheplaces.xyz/).
Run `python3 android/regions/retail.py /path/to/output.zip` from the repository root.
Record the archive run identifier in `android/offline/credits.txt`.
The importer keeps point locations for selected retail categories with a brand ID and at least two branches.
Check the branch count and run StarterStream before publishing.
Listings are a snapshot. Check the retailer for recent moves and closures.

## Background downloads

Start a regional download from Maps. The Android data sync service owns the transfer.
It uses the same local storage and tile installer as the map. Only the installed app can start the service.
Android can display progress and Pause in a notification. Return to Maps to inspect the transfer.
Choose the same region to resume it. Completed tile batches and shared tile ownership survive interruptions.
A custom walking section is saved in one operation. Restart an interrupted walking section from the beginning.

For the release check, start a region with several batches. Switch apps and check that more batches commit.
Return to Maps, pause and resume the region. Check the saved region after relaunch with networking off.
Force-stop, Android time limits, storage limits and network failures can interrupt a download.
The service logs each saved batch under the `MapTransfer` tag. Check that the log continues with the screen off.
Regions start the world base layer at zoom 6. Lower base tiles exceed 8 MB. The overview draws those zooms.

## Wilderness field check on the emulator

Use synthetic positions only. Never use a real person's location or track.

1. Download two adjacent 3 km walking sections from **Maps → City or coordinates**. Lock the screen during each download.
2. Enable airplane mode. Restart the app. Check that the map name says **+ 1 joined** and shows contours.
3. Plan a hike from a trail in one section to a trail in the other. Check distance, time, climb and the profile.
4. Start **Record**, then **Use route** and **Start**. Lock the screen.
5. Replay fixes along the route with `adb emu geo fix`, one per second, with a 70 m detour.
6. Check the `MapGuide` log: turn cues, "Off route", "Back on route" and "End of the route".
7. Kill the app process. Check that the service restarts and the recording continues.
8. Finish the track. Check its profile, **Export GPX** to Downloads and **Import GPX** of that file.

The emulator check does not cover a real GPS receiver, battery saver, vendor background limits, Bluetooth audio or a phone restart.

## Sharing on two emulators

Use two emulators, a test server and two synthetic accounts. Never use real places or names.
A release build takes plain http to no server. Give the test server a certificate from a test root:

1. Make a test root and a `localhost` certificate with an OCSP URL. Android's revocation check refuses one without it.
2. On each emulator, run `adb root`. Add the root to the system store: bind a tmpfs copy over `/apex/com.android.conscrypt/cacerts` in zygote and its children. Repeat after each reboot.
3. Run `adb reverse tcp:PORT tcp:PORT` and sign in to `https://localhost:PORT`.
4. Replay synthetic GPS with `adb emu geo fix`, one fix a second.

| Step | Check |
| --- | --- |
| 1 | Share **Until I stop**. Lock the screen. Move for 10 min. The friend gets a position every 10 s and the battery level. |
| 2 | Reboot the sharing phone. Sharing resumes with a notification. The friend gets new positions. |
| 3 | Stop the server and turn on airplane mode for 5 min while moving. **N positions waiting to send** shows. After, the friend has the whole path in order, with no duplicates. |
| 4 | Stop. The friend's list drops the share at once. |
| 5 | Create a circle, invite, accept, share, pause and leave. A paused share with a left circle goes. |

Airplane mode alone does not cut `adb reverse`: an open connection keeps sending. Stop the server for step 3.
The emulator has no significant motion sensor and no network location. Step 2 also checks that a still phone without them sends again when it moves.

## P1 sharing on two emulators

Use the release APK, the test server and the two emulators of the sharing check, two synthetic accounts and synthetic
positions only. One account shares with the other and with a circle they are both in.

| Step | Check |
| --- | --- |
| 1 | **History** on the friend shows today's path and a stop with its times. Another day shows only what was shared then. |
| 2 | The friend adds a place in the circle. The sharer walks in and out. The friend gets "arrived at" and "left" once each. Jitter at the edge sends none. |
| 3 | The sharer's battery goes from 40 % to 15 % (`adb emu power capacity`). The friend gets one low-battery alert. |
| 4 | The sharer adds a privacy zone and walks into it. The friend sees one point in the zone, never the true position. |
| 5 | The friend taps **Ask for location now**. The sharer's open app sends a fresh fix. The friend sees "Answered". |
| 6 | The sharer starts a drive and taps **Share ETA**. The friend gets the push and sees the route and the arrival time. Arrival ends the share. |

## P1 drive on the emulator

Use the release APK, the HTTPS test server of the sharing check and one emulator. Use a public town and synthetic
data only: a synthetic OpenStreetMap camera tile (one camera on a public street) and a synthetic jam posted as
anonymous speeds by a test account. Replay GPS at 15 m/s (bike: 5 m/s) along the route the guidance service logs.

| Step | Check |
| --- | --- |
| 1 | Lanes: only where the map data has `turn:lanes`. Overture tiles have none, so this step is the DriveMore spec only. |
| 2 | A camera on the route: the banner shows "Speed camera · N m · limit …" from about 500 m, and the voice says "Speed camera ahead". |
| 3 | A jam posted after Start: within a minute "Faster route · saves N min" shows. **Take it** gives the new route, and guidance goes on. |
| 4 | **Along route → Gas**: rows show "+N min", lowest first. **Add stop** reroutes through the stop. The stop is passed, and the drive arrives. |
| 5 | The notification shows the next turn with its distance, and the arrival time. |
| 6 | **Saved → New list**, a name in the sheet, then save a place to that list. Export it as KML: the file is in Downloads. |
| 7 | A bike ride on town streets: Bike times, Start, and the notification shows the next turn with its distance and the distance left. |
| 8 | Map updates: the installed app's catalog release is the current one, so no map is out of date. This step is the MapUpdate spec only. |

## SOS on two emulators

Use the test server and the two emulators of the sharing check, two synthetic accounts and emulator numbers only.
Never text a real number. The sender's contacts: the friend's emulator (with an account) and one more emulator number (text only).
Check the texts in the friend's message app and in the sender's sent texts (`content://sms/sent`).

| Step | Check |
| --- | --- |
| 1 | Hold SOS for 3 s with the network on. Both contacts get the text with the map link, the time and the battery. The friend sees the SOS share and the trail. The sender's screen shows sent, and seen when the friend opens it. |
| 2 | Turn off Wi-Fi and mobile data (`adb shell svc wifi disable`, `svc data disable`) and stop the server, then hold SOS. The texts still go over the cell network. The screen says the server is not reached yet. Start the server and turn data on: the SOS goes from the queue. |
| 3 | Practice to one picked contact. Only that contact gets the "TEST, not an emergency" text. |
| 4 | I am safe. Every contact gets "I am safe". The friend's list drops the share. |
| 5 | A short tap on the hold button sends nothing. |

Airplane mode also turns off the cell radio, so no text can go: say so, and use the emergency call.
Delivery reports depend on the network: the emulator's modem may give none, and then the screen stays at "sent".

## Safe hike on the emulator

Use the release APK, synthetic positions on a public trail and emulator numbers only. Never text a real number.
Fixes go through the test location provider (`cmd location providers set-test-provider-location gps`), one a second.
On these emulators a text to `+15551234567` comes back to the same phone's inbox.

| Step | Check |
| --- | --- |
| 1 | Turn on airplane mode. **Text my position** says the cell radio is off. A text that fails says "Not sent: the cell radio is off". |
| 2 | Turn airplane mode off, and Wi-Fi and mobile data off. **Text my position** to the emulator number. The text arrives with the coordinates, accuracy, time, battery and the map link. |
| 3 | Plan a route outside the downloads with data on. **Start** shows **Not downloaded here** with the missing parts. **Download missing parts** gets them. **Start** then goes straight to guidance. |
| 4 | Set the emulator's magnetometer and accelerometer (`adb emu sensor set`). **Compass** shows the heading, the bearing and the distance. A low accuracy shows the figure-8 hint. |
| 5 | Turn data off. Start a walk on a bundled trail. Lock the screen. Replay a 2-hour hike: two rests, one 90 m detour, the battery from 80 % to 15 %. The `MapGuide` log has "Off route" and the way back. The notification shows the metres to go and the battery. The app process is the same at the end. |

The emulator check does not cover a real GPS receiver, a real magnetometer near metal, a real cell network or vendor battery limits.


## Journey check

Every release with a user flow runs real trips the way a person uses the app, before it is published. Specs and
emulator steps check parts one at a time; they passed on 0.1.46, and its real drive still failed. Tools and
commands: [test/journey](../test/journey/README.md). Use public places and synthetic positions only.

1. **Trips.** [trips.json](../test/journey/trips.json) holds at least 5 public trips in different places: a city to
   city drive with a freeway choice (Salt Lake City to Ogden: I-15 or US-89), drives in another state and another
   country, a bike ride and a hike. Never a person's home or real place.
2. **Reference router.** Run `free -g` first. Download the Geofabrik extracts of the trips into
   `~/.cache/mr-map-ref/osm/` and build Valhalla tiles in a container (`--memory=3g`, image
   `ghcr.io/valhalla/valhalla`). Serve them on `127.0.0.1:18602` (never 18190 or 18080). Delete the extracts after.
3. **Compare.** `node test/journey/route.mjs`, then `node test/journey/compare.mjs`. Valhalla times our path
   (`trace_route`) and its own route. A trip fails when our path is more than 5 % slower, or when our line covers
   under 80 % of the reference's main road (drives and walks). Fix the cause, never the threshold.
4. **Replay.** Install the release APK on the emulator. Open each drive, bike and walk trip, tap **Start**, start the
   screen recording, and run `python3 test/journey/replay.py TRIP DIR`: one fix a second at the road speeds of the
   route, slower at turns, with 4 m of correlated GPS noise, to arrival. The transcript lists every utterance from
   the voice (`Spoken start` and `Spoken done` in the `MapGuide` log) with its distance to the turn. Every cue must be
   a whole sentence, end before its turn, and each turn gets its second cue.
5. **Review.** A separate reviewer with no build context watches the frames and reads the transcript as a driver
   would, and lists the problems. Its blocking findings are fixed before the release.
6. Proof goes to `~/.cache/mr-map-android/proof/journey/`. Stop the emulator and the router after.

The check does not prove real audio, Bluetooth, a real GPS receiver (tunnels, urban canyons) or vendor battery limits.

### Results (2026-12-19, 0.1.47)

Reference: Valhalla built from the Geofabrik extracts of Utah, Delaware and Luxembourg. "Reference time of our path" is
Valhalla's time for our line (`trace_route`), so both routes are timed by one model. Replay: Android 15 emulator,
release APK, 4 m GPS noise, the road speeds of the route. Proof: `~/.cache/mr-map-android/proof/journey/`.

| Trip | Mode | Ours in the app | Reference route | Reference time of our path | 0.1.46 | Path | Voice on the replay |
|---|---|---|---|---|---|---|---|
| Salt Lake City → Ogden | Drive | 42 min, 50.1 km | 34 min, 50.4 km | −0.5 % | +25 % (I-15 then a slow detour) | Yes: I-15, the US-89 exit | 24 cues, all whole and before the turn but one (ended 6 m past a turn 72 m after another; fixed after the run) |
| Provo → Salt Lake City | Drive | 54 min, 74.3 km (Node) | 47 min | −2.8 % | No route | Yes: I-15 | Not replayed |
| Wilmington → Dover | Drive | 57 min, 81.0 km | 51 min | +2.0 % | No route | Yes: I-95, DE-1 | 20 cues; one began 21 m before its turn and ended 13 m past; the arrival was not said |
| Luxembourg → Esch-sur-Alzette | Drive | 20 min, 18.6 km | 13 min | +0.3 % | +12.6 % | Yes: A4 | Run 3 (all fixes): 17 cues, every turn said, the arrival said in full; one cue for a turn 29 m after the last ended 4 m past it. Runs 1 and 2 found the cut arrival and the silent last turns |
| Luxembourg station → Philharmonie | Bike | 16 min, 3.1 km (replay); 3.5 km after the fix with no steps | 12 min | −16 % over steps; +14.9 % with no steps: fails | −14 % | Over a flight of steps (fixed: bikes use no steps); now a slower way than the reference | 50 cues: too many; 4 ended after their turn (bike cues not changed) |
| Ensign Peak | Walk | 28 min, 2.1 km (streamed tiles) | 14 min, 1.1 km | −8.4 % with a downloaded walking section (1.1 km); +78 % on streamed tiles | — | Yes with a download; a 1 km detour and a U-turn on streamed tiles | 23 cues, all before their turns |

Review (a separate agent with no build context, frames and transcripts only): 2 blocking findings, the silent last
turns in Luxembourg and the bike over steps, both fixed and the Luxembourg drive replayed again. Fixed from its major
findings: the arrival not said, the speed unit that changed between km/h and mph, and the jumping speed. Still open:
"take the exit" with no exit number or direction (Overture `destinations` are not used yet), road numbers such as
I-15 never said (names only), long silence on a freeway, the arrival card with coordinates for a coordinate search.

Our times are higher than the reference's: the app counts waits at junctions, and its class speeds are lower. Open:
the late cue on the Wilmington trip (the service's position was about 5 s behind the replay; cause not found), the
bike cue count and steps on a bike route, and walks on streamed tiles (the tiles drop short links such as crossings).

### Results (2026-12-20, 0.1.49)

Same reference (all 6 trips pass `compare.mjs`, as in 0.1.48) and method. Replays use `--wait`: the replay holds the
start a fix a second while the taps go on (`gps.py`). Proof: `~/.cache/mr-map-android/proof/049/`.

| Trip | Mode | Voice on the replay |
|---|---|---|
| Provo → Salt Lake City | Drive | 20 cues, all before their turn; "Continue on I-15 North for 63 kilometers" after the merge (first replay of this trip) |
| Salt Lake City → Ogden | Drive | 24 cues, all before their turn; "Continue on I-15 North for 18 kilometers" |
| Wilmington → Dover | Drive | 24 cues, all before their turn; "Continue on DE-1 South for 64 kilometers" |
| Luxembourg → Esch-sur-Alzette | Drive | 18 cues, all before their turn (the first try failed with "Streets not on this device"; the second passed) |
| Luxembourg station → Philharmonie | Bike | 28 cues; the bike turn cue now starts about 5.5 s before the turn and joins a turn within 40 m. Before the fix, 5 of 34 cues ended 1–4 m after their turn. One "Make a U-turn now" starts 53 m before a U-turn the route makes 45 m before the end |
| Ensign Peak | Walk | 23 cues, all before their turn (first replay of this trip); no "Off route" on the switchbacks (before the fix, 25 s of "Off route" while on the trail) |

UI journey: 13 taps; the stop said when reached ("You reached your stop, Chevron."); the sheet and Android's question
both name the latest end of the ETA share; after arrival the tab shows "Sharing · 1", as before the ETA share.

Found by the replays and fixed: the test GPS gives a fix only when one is set, so a page that asks after the set gets
none, and `adb root` ends the replay's adb shell and log stream (the cause of "the test GPS stopped" in 0.1.48);
a walk in a map saved for a drive found no path and did not read the streets; the walk position jumped to the next
leg of a switchback; the service took 1.4 m/s for a fix with no speed, so bike turn cues came late.
Open: walks on streamed tiles take a longer way than with a downloaded walking section (2.1 km against 1.1 km at
Ensign Peak); the bike route's U-turn near its end.

### Results (2026-12-20, 0.1.48)

Same reference and method; replays with the 0.1.48 release build. Proof: `~/.cache/mr-map-android/proof/ui-simple/journey/`.

| Trip | Mode | Reference time of our path | Voice on the replay |
|---|---|---|---|
| Salt Lake City → Ogden | Drive | −0.5 % | 23 cues, all whole and before their turn; "Merge onto I-15 North", "Take the exit toward US-89 North, South Ogden" |
| Provo → Salt Lake City | Drive | −2.8 % | Not replayed |
| Wilmington → Dover | Drive | +2.0 % | 22 cues, all before their turn; the service no longer falls behind (it lagged 7–11 s at the end in 0.1.47; now under 0 s), the arrival said |
| Luxembourg → Esch-sur-Alzette | Drive | +0.3 % | 16 cues, all before their turn, the arrival said |
| Luxembourg station → Philharmonie | Bike | +0.3 % (was +14.9 %) | Screen off: 37 cues on 3.8 km (50 on 3.1 km in 0.1.47); then the "now" cue moved to 4.5 s ahead and a warning waits for the last turn (after this replay) |
| Ensign Peak | Walk | −8.4 % | Not replayed |

UI journey (a first-time user: search, directions, start, add a stop, share the ETA, arrive): 13 taps, as in Google
Maps; 17 drive cues, all before their turn. See [ui-simple.md](ui-simple.md). Open: a long freeway stretch has no
cue between the merge and the exit early cue; a walk or bike with the map open is spoken by the page, which the
replay does not log.

