# Simple UI: Google Maps use of the existing elements

The user's words: "there's way too many buttons, the UI got way more confusing and it needs to have the simplicity
and usage of Google Maps, where instead of creating a button to do something you use the existing elements when
possible."

Rule: a job uses an element that is already on the screen (the search bar, a place on the map, the sheet, the ETA
bar, a long press) before it gets a button. Every feature stays reachable. SOS stays one tap from the main map and
from the lock screen.

Method: the release APK on the Android 15 emulator (Pixel 8), with synthetic GPS at public places. A count is every
tappable control on the screen in the accessibility tree (buttons, toggles, links, fields, menus), not text and not
result rows. Screenshots and trees: `~/.cache/mr-map-android/proof/ui-simple/before/` and `after/`.

## Screens: what Google does, what changed

Counts: 0.1.47 before, 0.1.48 after, same method and same place. Google: what the Google Maps flow on Mobbin shows.

| Screen | Before | After | Google Maps (Mobbin) | What changed |
|---|---|---|---|---|
| Map | 18 | 13 | Search bar with mic and account picture, scrolling chips, layers, Locate, Go ([Get directions](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13)) | ⋮ became the profile menu; chips only search (Maps, Plan hike, Record moved to the menu); the rail is SOS and Locate (no zoom, reset, compass); the sheet has no buttons; at start the map only centres on you (no card) |
| Search results | 18 | 8 | The list, filter chips, the map behind ([Get directions](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13)) | Rail and Near me go when the list is around you; Search all maps is the last row; a name with no match in view searches every map by itself |
| Place card | 26 | 18 | Directions, Start, Call, Save, Share in one row | Route from removed (tap From in directions); SOS shows; Share has its label. 0.1.49: Start left the card, so Directions is the one primary action (Start is in the directions sheet) |
| Directions (drive) | 31 | 25 | From and To fields, ⋮ for add stop and options, modes, Start and Steps ([Directions](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a)) | From and To are buttons; Add stop sits under them; Along route and End route removed; avoid options under Route options; chips and tabs hide |
| Directions (walk) | 28 | 15 | Same | Save route area and 3D preview under More; chips and tabs hide |
| Drive guidance | 9 | 5 | Turn banner; search, sound, report on the side; ETA bar with Exit; swipe up for add a report, share trip progress, search along route, directions ([Sharing trip progress](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc)) | The second X, Steps, Along route, Share ETA and Overview went into the ETA bar (tap or swipe up); Recenter only after a pan |
| Walk guidance | 23 | 5 | Banner, ETA bar with Exit | Search bar, chips, tabs and zoom hide; Exit and Mute in the bar; Steps, Text my position and Compass behind the time; SOS and Locate on the side |
| Arrival | — | 14 | "You have arrived", Done | The name, not coordinates; Parking nearby; the X closes (no Done) |
| People | 20 | 11 | Location sharing: new share, the people, settings behind ⋮ | Refresh only after a failure (Retry); Circles, Places, Privacy zones, Account in one fold; SOS moved to the map and the menu |
| SOS | 22 | 17 | (Google has none; Life360 SOS: one button, hold, countdown) | The rail and chips no longer cover it; the hold, Text my position, contacts and Practice stay |
| Offline maps | 13 | 13 | [Downloading a map](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | Map settings left this sheet (a Settings row stays) |
| Settings | 16 (a fold in Offline maps) | 20 (its own sheet) | Settings behind the account picture | All settings in one sheet behind the menu; the endpoints are typed in the sheet (prompt() did nothing on Android) |
| Menu (new) | — | 8 items | Account menu: settings, offline maps, timeline, sharing, help | Offline maps, Settings, Plan a hike, Record a track, Compass, Emergency SOS, Sharing account, Report an issue |

SOS: one tap from the main map (the red SOS opens the SOS sheet with the hold button, as before), from the menu, and
from the lock screen: the sharing notification and now the guidance and recording notification have an SOS button.


## Flows: taps against Google Maps

The UI journey (emulator, release APK, synthetic GPS at the Utah State Capitol, a synthetic test account on a local
test server): a first-time user searches a place, gets directions, starts the drive, adds a stop, shares the ETA and
arrives. Proof: `~/.cache/mr-map-android/proof/ui-simple/journey/final/` (taps.txt, a screenshot after each tap, the
screen recording, the voice transcript of the drive). Directions open the route at once from a fresh fix (no "Choose a
start" sheet), and a drive with the network starts with no download check.

| Step | Ours 0.1.48 | Google Maps | 0.1.47 (from its screens) |
|---|---|---|---|
| Search a place | Tap the search bar, type, tap the result (2) | Same (2) | Same, plus Search all maps when the name is not in view (2–3) |
| Directions | Directions (1) | Directions (1) | Directions (1) |
| Start | Start (1) | Start (1) | Start, then Start anyway when not downloaded (2) |
| Add a stop | Search button, Gas, a station, Add stop (4) | Search, Gas, a station, Add stop (4) | Along route, Gas, a station, Add stop (4) |
| Share the ETA | Tap the time, Share ETA, the person, Android's Send (4) | Swipe up, Share trip progress, the person, Share (4) | Share ETA, the person, Share ETA, Send (4) |
| Arrive | Close the card (1) | Done (1) | Done (1) |
| Total | 13 | 13 | 14–15 |

The tap on a person starts the ETA share; Android then asks once before the app sends a location (the person must
agree in Android), where Google has its own Share button. The drive itself (6 km, a stop) gave 17 cues, every one whole and
before its turn, the stop said ("then your stop, Chevron, is ahead"), and the arrival card named "Liberty Park Pool".

Other flows:

| Flow | Ours 0.1.48 | Google Maps | 0.1.47 |
|---|---|---|---|
| Drop a pin | Long-press the map (1) | Long-press (1) | Tap the map (1) |
| Close a card | Tap the empty map or the X (1) | Tap the map (1) | The X (1) |
| Traffic endpoint | Menu, Settings, Traffic endpoint, type, Save (4) | — | Maps, Map settings, Traffic: then nothing (prompt() does not open) |
| SOS from the map | The red SOS, then hold 3 s (1 tap) | — | Same (1 tap) |
| Walk a route | Result, Directions, Walk, Start (4) | Same (4) | Same (4) |


## Where each moved feature is now

| Feature | Before | Now |
|---|---|---|
| Offline maps, downloads | Chip "Maps" and two sheet buttons | Menu (profile button in the search bar) → Offline maps |
| Map settings | A fold in Offline maps | Menu → Settings (its own sheet; also from Offline maps) |
| Global search and traffic endpoints | `prompt()` (did nothing on Android) | Settings → Global search / Traffic endpoint: type it in the sheet, Save |
| Plan a hike, Record a track | Chips | Menu → Plan a hike, Record a track |
| Compass | Map rail | Menu → Compass; tap the blue dot (My location) → Compass; walking guidance → tap the time → Compass |
| Zoom in, zoom out, reset | Map rail | Pinch, double-tap, mouse wheel |
| SOS | A red button over every screen; People → SOS | Red SOS on the map (idle, place card, my location) and on walking guidance; Menu → Emergency SOS; the lock-screen notification while sharing |
| Drop a pin | Tap the map | Long-press the map (a tap on a place opens it, a tap on empty map closes the card) |
| My location card | Sheet button "My location" | Locate button, or tap the blue dot |
| Route from | Place card button | Directions → tap From |
| Change the destination | End route, search again | Directions → tap To |
| Add stop | Button row | Directions: "Add stop" under From and To; drive: tap the time → Add stop, or the search button on the side |
| Avoid highways, tolls, unpaved | Always open | Directions → Route options |
| Save route area, 3D preview | Button row | Directions (walk, bike) → More |
| End route | Button | The X of the sheet |
| Along route (before Start) | Button | Removed before Start (Google has it only during the drive); during the drive: the search button, or tap the time → Add stop |
| Route overview | Drive rail | Drive: tap the time → Route overview |
| Recenter | Always during a drive | Only after the map was moved |
| Share ETA, Steps (drive) | Bottom row | Tap or swipe up the time → Share ETA, Steps |
| Steps, Text my position, Compass (walk) | Bottom row | Tap or swipe up the time |
| Arrival "Done" | Button | The X of the card |
| People: Refresh | Button | The list updates when People opens; Retry only after a failure |
| People: Circles, Places, Privacy zones, Account | Four buttons | People → "Circles, places and privacy" |
| Near me (search results) | Always | Only when the list is not already around you |
| Search all maps | Header button | The last row of the list |
| Report an issue | ⋮ menu | Menu → Report an issue |
