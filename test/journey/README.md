# Journey check

A release check that drives real public trips the way a person uses the app. It is an acceptance run, not a spec.
See [the release step](../../plans/android-release.md#journey-check) and [how routing works](../../plans/drive-ux.md#how-routing-works).

| File | What |
|---|---|
| [trips.json](trips.json) | The public trips: ends at public landmarks, the Geofabrik extract for each |
| [app.mjs](app.mjs) | Loads the app's own routing scripts (`android/offline`) in Node, with a disk cache of the Overture tile reads |
| [route.mjs](route.mjs) | Our route for each trip: time, path, tiles read, nodes visited, milliseconds |
| [compare.mjs](compare.mjs) | Our route against Valhalla built locally: fails a trip over 5 % slower or off the main road |
| [replay.py](replay.py) | Emulator replay of a trip at real speed with GPS noise, with a transcript of every spoken cue |
| [gps.py](gps.py) | The emulator's test GPS: keeps the test provider up, checks every fix, holds a point a fix a second |

Use a local emulator build with `MR_MAP_JOURNEY_TRACE=1` for replay only. Use synthetic positions.
That build writes route geometry and spoken instructions to the Android log. Never publish it.
Build the public APK with the variable unset. `android/verify` rejects builds with journey logging.

Run from the repository root, with Valhalla on `http://127.0.0.1:18602`:

```sh
node test/journey/route.mjs            # all trips; one trip: node test/journey/route.mjs slc-ogden
node test/journey/compare.mjs          # writes ~/.cache/mr-map-ref/compare.json
python3 test/journey/replay.py slc-ogden ~/.cache/mr-map-android/proof/journey/slc-ogden --wait 300
```

Start the replay before the taps: with `--wait N` it holds the trip's start a fix a second until you tap **Start**.
A test fix reaches only a location request that is already open, so one fix sent before a tap gives the page none.

`MR_MAP_OFFLINE=dir` loads the routing scripts of another release (for a before and after) and `--old` uses the
0.1.46 tile choice.

### Native stop timing

After building the APK, set `CLASSES` to the Android app's `build/tmp/kotlin-classes/universalRelease`.
Set `KOTLIN` to the Kotlin standard library JAR and `JSON` to the org.json JAR.
Run the synthetic stop sequence with JDK 21.

```sh
java -cp "$CLASSES:$KOTLIN:$JSON" test/journey/StopReplay.java
```

This checks the order of native cues with estimated speech durations. Use the emulator for actual speech timing.
