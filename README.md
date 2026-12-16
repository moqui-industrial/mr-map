# MR Map

MR Map is a private alternative to Google Maps. Find a street address, a business or a trailhead by name.
Download a region for the drive and a walking section for the backcountry. Search and routing work offline within saved coverage.

[Android guide](docs/Android.md) · [Android releases](https://github.com/moqui/mr-map/releases/latest)

## Navigate offline

These steps describe the Android v0.1.35 preview. Controls in a local source build can differ.

1. Open **Maps** and download the region for your trip.
2. Choose **Download walking section** for the trails you plan to use. Wait for **Available offline**.
3. Search for your destination. Open **Directions** and select **Drive**, **Walk** or **Bike**.
4. Check the route with the phone offline before you leave. Driving guidance still needs field verification.

## Search and privacy

Your phone searches installed maps and cached tiles first. Overture tile requests reveal the general area to the host.
Turn off **Maps → Map settings → Stream map** to stop automatic requests for missing map tiles.
**Search server** sends your query to the configured server and search provider.
See [network use and sharing](docs/Android.md#what-leaves-your-phone) for download sources and location controls.

## Build from source

Use the framework revision from [the companion change](https://github.com/moqui/mr-moqui/pull/299).
Install the [mobile build prerequisites](https://github.com/moqui/mr-moqui/blob/b9df4fcfe5a5456b89a93fa96c1c8bfeb1a07bb0/crates/moqui-mobile/README.md).
Run these commands from a clean directory. When reviewing a pull request, check out its head in the component directory before building.

```bash
git clone https://github.com/moqui/mr-moqui.git
cd mr-moqui
git fetch origin refs/pull/299/head
git checkout b9df4fcfe5a5456b89a93fa96c1c8bfeb1a07bb0
git clone https://github.com/moqui/mr-mantle.git runtime/components/addon/mr-mantle
git clone https://github.com/moqui/mr-map.git runtime/components/addon/mr-map
./moq build
target/release/moqui check --hemp
./moq test-client mr-map --spec StarterMap
```

For server setup, load the component seed data and open `/qapps/Map/Explore` with Maps access.
Use [the component configuration](MoquiConf.xml) for a normal installation.
The optional [compatibility script](deploy/stage) stages a limited Explore screen for older servers without room audiences.

For Android, set `MOQUI_ANDROID_KEYSTORE`, `MOQUI_ANDROID_KEY_ALIAS` and `MOQUI_ANDROID_KEYSTORE_PASSWORD_FILE` outside the checkout.
Run `runtime/components/addon/mr-map/android/build 0.1.4` from the framework root.
The [Field Atlas artwork](android/res/drawable/chart_map.xml) and [adaptive icon](android/res/mipmap-anydpi-v26/ic_launcher.xml) are editable Android resources.
See [offline voice](plans/voice.md) for the optional model and bundled fallback.
The [Parquet reader source](android/vendor/reader.js) and [rebuild script](android/vendor/rebuild) accompany the bundled library.
Run `android/vendor/rebuild` with npm to regenerate it. The Android build uses the checked-in bundle.
Direct area downloads are still in development. Use [the region compiler](android/regions/region.py) and **Import map**.

Follow the [release and offline checks](plans/android-release.md).
The [map data notices](android/offline/credits.txt) apply separately from the [source license](LICENSE.md).

## Install with Obtainium

Enter `https://github.com/moqui/mr-map` as the app source URL.
Keep the GitHub defaults. Obtainium needs a published release with an APK.
If you see “Could not find a suitable release”, check the [release list](https://github.com/moqui/mr-map/releases).

## Prepare an Android release

Use Bash on Linux with GitHub CLI, Android SDK Build Tools (`apksigner` and `aapt`), and GNU coreutils.
Use a GitHub identity with release write access. Keep signing keys outside this repository.

1. Set `PACKAGE_ID` and `CERT_SHA256` from the trusted signing record. Use 64 hex digits without colons.
2. Set `VERSION` to the three-part Android version name and `APK` to the signed standalone APK path.
3. Run the local check. Confirm that the version code exceeds the previous release's code.
4. Create a draft and verify its downloaded files.

```bash
CHECK_ONLY=1 ./prepare-release "$VERSION" "$APK"
./prepare-release "$VERSION" "$APK"
```

The second command uploads the APK, data, notices and SHA-256 checksums to a new draft.
If verification fails, leave the draft unpublished and investigate the mismatch.
Review the package, verify the notices and data, and add release notes.
Publish the draft as a stable release. Check that Obtainium finds it and installs the update.
