# Android release and offline acceptance

Finish with an APK that a traveler can install and update through Obtainium.
The release evidence must include an actual update on a device.

## Build and verify

Use the component directory. Keep the signing key outside the checkout.
The ARM64 application ID is `org.moqui.map`.
Use the same ID and certificate for later releases. The app opens central Florence without sign-in. The account shell starts at `/qapps/maps/Offline`.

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
Use Python with requests, pyarrow and shapely. Keep each release in its own cache.

```sh
python "$app/android/regions/extract.py" base/water base/land_use transportation/segment addresses/address places/place buildings/building
python "$app/android/regions/pack.py" florence.json
cmp florence.json "$app/android/offline/florence.json"
```

Check the matching data notices in `android/offline/credits.txt` before changing the extract.
The bundled data covers central Florence only. Keep Boston data out of the APK pending redistribution review.

## Device acceptance

1. Add the approved release source in Obtainium. Install the first signed APK through it.
2. Sign in. Verify that the app opens the map. Download the first region and its speech model.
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
