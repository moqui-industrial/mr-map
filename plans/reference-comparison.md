# Offline maps and location sharing

## How to read this review

The comparison uses the Android source and shared libraries at these revisions.
It covers user tasks and data flow. It does not certify every screen or every device.

- [Organic Maps d62f5b0](https://github.com/organicmaps/organicmaps/tree/d62f5b00496b7739591c6029013254de50036437)
- [Paralino 29c636b](https://github.com/paralino/paralino/tree/29c636b4f937f3237686861c911cece2b4e49f84)

Paths below are relative to those repositories. MR Map uses its own code and Overture data.
The [map engine](../android/offline/engine.js), [guidance](../android/offline/navigation.js), [file storage](../android/offline/regions.js) and [interface](../android/offline/main.js) run in the Android shell.
The server supplies [circle services](../service/mr/map/CircleServices.xml) and framework Maps screens.
A local map file and an account download currently use different formats.

## Organic Maps

| Task | Reference source | MR Map behavior and remaining check |
| --- | --- | --- |
| Start with no account | data/World.mwm and WorldCoasts.mwm | Requests a fresh fix on startup. Centers a matching offline map or shows the Natural Earth overview. Offer a local download outside street coverage. |
| Choose a region | data/countries.json, libs/storage/country_info_getter.cpp | Search installed maps. Select a 3 km square from GPS, city search or coordinates. Add a searchable worldwide catalog with coverage polygons and size estimates. |
| Install and update | libs/storage/storage.cpp, downloader_queue_universal.cpp, libs/mwm_diff | The device keeps imports in IndexedDB. Replacing the same bounds uses one transaction. Add signed manifests, resumable download, space estimates, revision history and recovery after power loss. |
| Download while moving | Android OnmapDownloader and DownloaderService | A missing area offers a download. The user confirms before transfer. Add a resumable queue and Wi-Fi enforcement. |
| Render a map | libs/drape, drape_frontend, indexer | Canvas draws clipped regional features and labels. Large regions need tiled indexes, level of detail, rotation and frame-time tests. |
| Day, night, accessibility | Android maplayer and resource themes | A light map has labeled controls. Add night colors, larger labels, contrast checks and TalkBack route controls. |
| Find addresses | libs/search/geocoder.cpp, postcode_points.cpp, reverse_geocoder.cpp | All three samples have address points. Add local postal, unit, interpolation and reverse lookup across all files. |
| Rank and filter results | libs/search/ranking_info.cpp, locality_scorer.cpp, features_filter.cpp | Search handles Unicode, coordinates, categories and house numbers. Test spelling tolerance, transliteration, synonyms and local context. |
| Inspect places | libs/map/place_page_info.cpp, libs/opening_hours, libs/descriptions | Labels, categories and coordinates. Add hours, contacts, access, amenities, descriptions and source dates. |
| Walk on streets and trails | libs/routing/pedestrian_directions.cpp, index_router.cpp | One local walking graph. Checks cover a named road and trail in each US sample. Add foot access by time, surface, wheelchair access and reliable entrance links. |
| Cycle or drive | libs/routing_common, libs/routing/maxspeeds.cpp, turns_generator.cpp | Walking only. Build separate cost and access rules, lane guidance and turn restrictions before enabling other modes. |
| Transit | libs/transit and libs/routing/transit_world_graph.cpp | No offline transit graph. Test transfers, stops and time validity. |
| Cross boundaries | libs/routing/cross_mwm_graph.cpp and cross_border_graph.cpp | Routes stop at the file edge. Join adjacent files by stable connectors and identify missing downloads before departure. |
| Plan multiple stops | libs/map/routing_manager.cpp | One origin and destination. Add via points, route options, alternatives and restore after app restart. |
| Follow and reroute | libs/routing/routing_session.cpp | Foreground GPS projects to a walking route. Three consecutive distant readings trigger a new route attempt. Test parallel streets, loops, tunnels, stale fixes and backtracking. |
| Speak maneuvers | libs/routing/turns_notification_manager.cpp, turns_tts_text.cpp, Android TtsPlayer | Bundled English clips play without a speech download. Add spoken street names, dynamic timing, localization, audio focus and Bluetooth testing. |
| Lock screen and vehicle | Android NavigationService and android/libs/car | Guidance stops when hidden. Add native background navigation, lock-screen controls and vehicle integration. |
| Terrain and outdoor planning | libs/terrain, libs/map/elevation_info.cpp and isolines_manager.cpp | No contours, elevation, grade, difficulty, surface or ascent profile. Verify with field tracks. |
| Record a trip | libs/map/gps_track_storage.cpp, Android TrackRecordingService | Destination history records endpoints only. Add pause, recovery, private track storage and deletion. |
| Save and exchange | libs/map/bookmark_manager.cpp, libs/kml/serdes_gpx.cpp and serdes_geojson.cpp | Device pins and used destinations. Add folders, colors and round trips for GPX, KML, KMZ and GeoJSON. |
| Edit and contribute | libs/editor/osm_editor.cpp | No offline edit queue. Separate local corrections from contributions and resolve conflicts on reconnect. |
| Distribution | Android app build and release listings | One signed ARM64 package with GitHub releases. Test other architectures, clean installs and in-place updates through Obtainium. |

## Paralino

| Task | Reference source | MR Map behavior and remaining check |
| --- | --- | --- |
| Separate personal and shared positions | LocationService.kt, SaveLocationUseCase.kt | Pins and route history stay local. Add a private device timeline, account separation and multi-device recovery. |
| Choose recipients | LocationSharingContract.kt, LocationSharingContractFilter.kt | Server circles and timed audiences exist. Test independent precision, field filters and expiry for each recipient. |
| Track in the background | LocationService.kt and LocationServiceLauncher.kt | The walking watch stops when hidden. Validate consent, persistent notification, battery profiles, reboot and immediate stop. |
| Work offline | PendingLocationHistoryDao.kt and LocationHistoryDao.kt | Offline routes and pins persist separately from sharing. Add an encrypted outbox, bounded retries, idempotent replay and retention. |
| Protect locations | CryptoCore.kt, GroupCryptoKeyRotation.kt, MemberCryptoKeyRotation.kt | No verified end-to-end encryption for shared coordinates. Require device enrollment, revocation, key rotation and independent review. |
| Hide sensitive areas | PrivacyZoneObfuscator.kt, PrivacyZoneSharedLocationDao.kt | Approximate server sharing does not implement local privacy zones. Apply zone rules before queuing any shared fix. |
| Notify on movement | direct tracking/geofence/GeofenceManager.kt, BatteryAlertEventEntity.kt | No verified arrival, departure or low-battery delivery. Test stale readings, missed transitions, deduplication and offline state. |
| Recover trip data | ExportPersonalLocationHistoryUseCase.kt and ImportPersonalLocationHistoryUseCase.kt | No personal history interchange. Test round-trip recovery and deletion on all devices. |
| Manage sharing without Google services | Android direct source set, MapLibre screens and core notification processors | Test push delivery, reconnect, group membership changes and device status without Google services. |

## Acceptance order

1. On a fresh phone, install once, choose a region and disable network access. Relaunch and find both endpoints.
2. Check both road and trail walks in [the offline tests](../test/client/pages/StarterMap.page.js). Walk them with an actual phone before treating field behavior as verified.
3. Check a wrong turn, poor signal, missed announcement, screen lock, app kill and restart. Record each failure separately.
4. Verify one region download includes addresses, paths, map detail, graph, notices and guidance. Check atomic replacement, storage pressure and rollback.
5. Confirm that an explicit online search uses the configured provider. Check that ordinary typing stays local.
6. Verify destinations survive a signed upgrade. Clear the history and check that no saved pin is deleted.
7. Test emergency and sharing workflows independently with consenting accounts. Show the last fix time. Never report delivery without confirmation.

The release remains a walking preview. Traffic, current incidents, live friends and remote alerts require connectivity.
