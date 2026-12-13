# mr-map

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

The second command uploads the APK and SHA-256 checksum to a new draft.
If verification fails, leave the draft unpublished and investigate the mismatch.
Review the package, attach required license notices and data, and add release notes.
Publish the draft as a stable release. Check that Obtainium finds it and installs the update.
