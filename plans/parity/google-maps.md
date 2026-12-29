# Google Maps parity

Phase 1 of the [parity loop](../parity-loop.md): its columns, pass rules and stop rule. 65 possible jobs, from the
Google Maps flows on Mobbin (each job links to its flow). A reviewer with no build context scores each round from the
screen recordings and side-by-side images. The cells show the last round; "Pass by round" shows every round, first to last.

Test places are public. The positions are synthetic. The recordings and the reference images stay on the build machine.


### Map

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| M1 | [Open the app: the map is on me](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 0 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | From launch to a drawn map takes about 8 s, with blank screens and then an empty map. |
| M2 | [Read the map: roads by class, names, road numbers, places with icons, towns](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 0 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| M3 | [Pan, pinch, double-tap, two-finger rotate; the compass turns north up](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| M4 | [Locate me; a second tap turns the map to my heading](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| M5 | [Layers button: map type Default, Satellite, Terrain](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | yes | yes | yes | **no** | **no** | yes | ✗ ✗ | Satellite is blurred and leaves plain map strips unfilled for over 6 s; Terrain looks almost like Default. |
| M6 | [Layers button: Traffic and Cycling details](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | **no** | yes | yes | yes | yes | **no** | ✗ ✗ | Traffic draws nothing: "No live traffic here now". Only the cycling layer works. |
| M7 | [Tap a place on the map to open its card](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| M8 | [Long-press to drop a pin: address, Directions, Save, Share](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | yes | **no** | **no** | ✗ ✗ | The address is broken: "Utah State Capitol 350 N State St," with a loose comma, shown three times. |
| M9 | [Dark mode, from the phone or from Settings](https://mobbin.com/flows/5da42400-a8dd-4ca1-88ca-098a1af773c6) | 4 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |

### Search

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 | [Tap the search bar: recent searches, Home and Work before typing](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| S2 | [Type part of a name: suggestions with icon, address and distance; tap one](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | yes | yes | yes | yes | **no** | yes | ✗ ✗ | Liberty Park shows three times, and the last rows have a different icon and text indent. |
| S3 | [Search a brand (Starbucks, Apple Store): pins on the map and a list](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 2 | yes | yes | yes | **no** | yes | **no** | ✗ ✗ | Apple Store took 1.8 s and lists one store, although its own suggestions show three. |
| S4 | [Tap a category chip (Restaurants, Coffee, Gas)](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 1 | yes | yes | yes | yes | yes | **no** | ✗ ✗ | The same restaurant shows twice in the first three results (Arlo Restaurant and Arlo). |
| S5 | [Filter and sort the results: Open now, distance, kind](https://mobbin.com/flows/5c63cbee-0046-4e56-aa75-d998c39fb28d) | 2 | yes | **no** | yes | yes | yes | **no** | ✗ ✗ | No filter for the kind of place; District Coffee shows twice (Company and Co.). |
| S6 | [Move the map, then Search this area](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | yes | yes | yes | yes | yes | **no** | ✗ ✗ | Publik Coffee shows twice at the same distance in the new results. |
| S7 | [Search a street address](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | The address took 2.0 s, and most of the map was still blank when the card opened. |
| S8 | [Search a city: its outline area, Directions, Download offline map](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| S9 | [Search by voice](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | **no** | yes | yes | **no** | yes | **no** | ✗ ✗ | The evidence stops at Listening: no spoken words, no search and no result. |

### Place card

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | [Read a place: name, kind, open or closed, address, phone, website, drive time](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | The drive time comes about 9 s after the card and pushes all rows down. |
| P2 | [Pull the card up to full height and down to close it](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| P3 | [See the hours of the week](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | yes | yes | yes | yes | **no** | yes | ✗ ✗ | The open hours run off the screen at Friday; today is not marked, Sunday is not visible. |
| P4 | [Call and open the website](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| P5 | [Share a place as a link](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 2 | **no** | **no** | yes | yes | **no** | **no** | ✗ ✗ | Share only copies text to the clipboard ("Paste it to share"); no share sheet and no link is visible. |
| P6 | [More: Add label, Download offline map, Set as parking location](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | yes | yes | yes | yes | yes | **no** | ✗ ✗ | A label replaces the real name: Trolley Square is gone from the card. |

### Directions

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| D1 | [Directions from my location to a place](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| D2 | [Change the start and the destination in the two fields; swap](https://mobbin.com/flows/a83a1a58-dfc3-4e59-a9aa-7d24ae30a738) | 2 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| D3 | [Compare drive, transit, walk and bike times in one row](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 0 | **no** | yes | yes | yes | yes | **no** | ✗ ✗ | The Transit tab shows no time, so the four modes cannot be compared in one row. |
| D4 | [Choose another route on the map; each shows its time](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| D5 | [Add a stop, order the stops](https://mobbin.com/flows/bbaabf92-6f06-47c2-901b-f7e816d48f0e) | 3 | **no** | **no** | yes | yes | yes | yes | ✗ ✗ | A stop is added, but ordering the stops is not shown and there is no drag handle. |
| D6 | [Route options: avoid tolls, highways, ferries](https://mobbin.com/flows/a342b30e-819d-4bfb-bf5e-b41a44adb4ed) | 2 | **no** | **no** | yes | yes | yes | yes | ✗ ✗ | There is no avoid ferries option; the third choice is Avoid unpaved. |
| D7 | [Set a depart or arrive time](https://mobbin.com/flows/cc8bf59c-89b1-44c8-8f90-292d2542c526) | 4 | yes | **no** | yes | yes | yes | yes | ✗ ✗ | The time is a closed field with a default; Google shows the wheel at once. Choosing a time is not shown. |
| D8 | [Read the steps](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | yes | **no** | yes | ✗ ✗ | Route choices and four lines of notes push the steps down; only two full steps are visible. |
| D9 | [Preview the route step by step](https://mobbin.com/flows/94267441-afa5-46c2-9360-869df4483fa9) | 1 | yes | **no** | yes | yes | **no** | yes | ✗ ✗ | The step is at the bottom, not in a top banner, and the map does not mark the turn. |
| D10 | [Transit route: lines, transfers, times](https://mobbin.com/flows/cee1948d-802a-4d78-b7eb-2110d49e52fc) | 1 | yes | yes | yes | yes | **no** | **no** | ✗ ✗ | The map keeps the driving routes; the bus lines and stops are not drawn. |
| D11 | [A route in town in under 5 s, 80 km in under 15 s](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 0 | yes | yes | yes | **no** | **no** | yes | ✗ ✗ | The town route line needs about 5.1 s, and its map stays blank for 3 s more; the 70 km map has large blank areas. |

### Drive

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| G1 | [Start: turn banner, Then, map tilted and heading up, time and Exit bar](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 1 | yes | yes | yes | yes | **no** | **no** | ✗ ✗ | Tells the driver to use the right lane just before a left turn; at the start a message covers the arrow. |
| G2 | [Voice in time for the whole drive (Provo to Salt Lake City, 74 km)](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | yes | yes | yes | **no** | **no** | **no** | ✗ ✗ | Says "keep right" for a square right turn onto 300 North; search took 12.5 s; route map is blank. |
| G3 | [Lanes for the turn](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | yes | yes | yes | yes | yes | **no** | ✗ ✗ | Marks the right-only lane, but the route turns left onto North Temple a few metres later. |
| G4 | [Speed and speed limit](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | **no** | yes | yes | yes | yes | **no** | ✗ ✗ | The speed limit is missing for the whole recording; only the speed shows. |
| G5 | [Miss a turn: a new route at once](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | The new route comes only 5 s after the car leaves the route; until then the banner shows the old turn. |
| G6 | [Search along the route and add a stop](https://mobbin.com/flows/bf9d3e63-8348-404e-aa5a-6b13d21ae74b) | 4 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | The coffee list along the route needs about 2 s after the tap. |
| G7 | [Report police, a crash, a hazard](https://mobbin.com/flows/43be898e-75de-4464-a7c2-621404aa0b27) | 2 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| G8 | [See and hear police, crashes and cameras ahead](https://mobbin.com/flows/814e0239-1624-47d5-93de-df6d0dd40398) | 0 | **no** | yes | yes | yes | yes | **no** | ✗ ✗ | Only police is shown on the banner; no spoken police warning is in the voice log, and no crash or camera is shown. |
| G9 | [Traffic on the route and a faster route](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | yes | yes | yes | yes | yes | **no** | ✗ ✗ | The offer says "saves 10 min", but the new route is 1 min longer (11 min, 11:06, before 10 min, 11:05). |
| G10 | [Pull up the bar: report, share trip, search, preview, directions, settings](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 1 | yes | **no** | yes | yes | yes | yes | ✗ ✗ | Preview route is missing from the pulled-up menu. |
| G11 | [Share trip progress until I arrive](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| G12 | [Mute, move the map, Re-centre](https://mobbin.com/flows/bf7ec211-72de-4b40-b431-2b12ed41a204) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| G13 | [Arrive: the side, parking nearby, Done](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | yes | yes | yes | yes | **no** | **no** | ✗ ✗ | "Parking nearby" gives lots 0.9 to 1.4 mi away, none at the park; a message covers the locate button. |
| G14 | [Next turn on the lock screen](https://mobbin.com/flows/76379bad-c786-49fe-949d-bc5dfb70553e) | 0 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |

### Walk and bike

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| W1 | [Walk directions: dotted line, time, flat or hilly; the same length from streamed and downloaded maps](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | yes | yes | yes | yes | **no** | **no** | ✗ ✗ | The same walk shows 15 min and 22 min on one sheet; the low height label overlaps the graph. |
| W2 | [Walk guidance with voice, screen locked, off-route warning (one offline hike)](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | yes | **no** | yes | **no** | **no** | yes | ✗ ✗ | The off-route help needed 19 s; the map stays north up, and a battery text wraps under the arrival time. |
| W3 | [Bike route and guidance](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 1 | **no** | **no** | yes | **no** | yes | yes | ✗ ✗ | No voice at all: the spoken log is empty. The first route took 10.1 s, and the map stays north up. |

### Saved and history

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| L1 | [Save a place to a list](https://mobbin.com/flows/fcd1f02e-80a9-421a-8078-996a8eb13b7c) | 2 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| L2 | [You tab: lists, recent places, timeline](https://mobbin.com/flows/87956590-b25c-4980-92dc-d5e172c96552) | 1 | **no** | **no** | yes | yes | yes | **no** | ✗ ✗ | The timeline is missing in the You tab. |
| L3 | [Make, edit and delete a list](https://mobbin.com/flows/c2de7af3-db92-4b74-8112-1b0450f54c19) | 4 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| L4 | [Open a list on the map; remove a place from it](https://mobbin.com/flows/283398e6-89df-4e79-b2c5-3befa7cdb274) | 2 | yes | yes | **no** | yes | yes | yes | ✗ ✗ | Three taps (You, Favorites, Remove); Google Maps needs two. |
| L5 | [Share a list](https://mobbin.com/flows/a9e6ee32-f145-4883-83cf-c6f0dabdfe88) | 3 | **no** | **no** | yes | yes | **no** | **no** | ✗ ✗ | Share copies a text of the places to the clipboard; there is no list link and no share sheet opens. |
| L6 | [Timeline: a day of my own path and stops, choose the day, delete it](https://mobbin.com/flows/779aac73-d150-4c01-b923-aed5aea0b8f2) | 3 | **no** | **no** | yes | yes | **no** | **no** | ✗ ✗ | The path has long straight lines across the city; a stop has no name; delete is not shown. |

### Offline

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| O1 | [Download the map I see or a named area, with its size](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | yes | yes | **no** | yes | yes | **no** | ✗ ✗ | Four taps, Google Maps needs three; the list is the same before and after the download, so no new map is shown. |
| O2 | [See, update and delete downloads](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | **no** | **no** | yes | yes | yes | yes | ✗ ✗ | There is no Update for a downloaded map, only Open and Remove; the page of the map shows no size or date. |
| O3 | [Search and get directions with no network](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | yes | yes | yes | **no** | yes | yes | ✗ ✗ | With no network, the Trolley Square search needs about 2 s before its card opens. |

### Share, account, safety

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| A1 | [Share my location: person, time, start and stop](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | yes | yes | **no** | yes | yes | yes | ✗ ✗ | Five taps to start sharing (People, Share, Ben, Share, SEND); Google Maps needs four. |
| A2 | [Account menu: timeline, sharing, offline maps, settings, help](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 1 | yes | **no** | yes | yes | yes | yes | ✗ ✗ | There is no Help entry in the menu, only Report an issue. |
| A3 | [Settings: short groups, each opens its own page](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 2 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |
| A4 | SOS one tap from the map (safety set; Google Maps has none) | 1 | yes | yes | yes | yes | yes | yes | ✗ ✓ |  |

## Not possible

| Job in Google Maps | Reason |
|---|---|
| Ratings, reviews, review search, photos, videos, "Know before you go" | No free source. They belong to Google and its users. A made-up value is forbidden |
| Popular times, live busyness, wait times | They come from the positions of Google's own users. No free source |
| Street View, Immersive View, Live View | No free worldwide street or 3D photo source |
| Menus, tickets, reservations, orders, hotel prices, price range | Paid partner data |
| Ride services and their prices | Each service needs a business contract |
| Following, messages to businesses, Local Guides | They need Google's social network |
| Traffic forecast for a later hour ("usual traffic") | No free source of past speeds. A depart time is possible, with road speeds |
