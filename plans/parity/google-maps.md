# Google Maps parity

Phase 1 of the [parity loop](../parity-loop.md): its columns, pass rules and stop rule. 65 possible jobs, from the
Google Maps flows on Mobbin (each job links to its flow). A reviewer with no build context scores each round from the
screen recordings and side-by-side images. The cells show the last round; "Pass by round" shows every round, first to last.

Test places are public. The positions are synthetic. The recordings and the reference images stay on the build machine.


### Map

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| M1 | [Open the app: the map is on me](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 0 | yes | **no** | **no** | **no** | **no** | yes | ✗ | A 'The app was stopped' notice needs an extra tap; about 5 s of blank map; search hint is cut off; no Directions button |
| M2 | [Read the map: roads by class, names, road numbers, places with icons, towns](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 0 | **no** | **no** | yes | **no** | **no** | **no** | ✗ | No place names or icons, road numbers or town names; most of the region map stays blank and 'Loading map' for seconds |
| M3 | [Pan, pinch, double-tap, two-finger rotate; the compass turns north up](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Half the screen has another map style after pan and zoom, with a hard seam; double-tap, rotate and compass are not shown |
| M4 | [Locate me; a second tap turns the map to my heading](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | **no** | **no** | **no** | yes | **no** | yes | ✗ | The second tap does not turn the map to the heading; the first opens a large 'My location' card |
| M5 | [Layers button: map type Default, Satellite, Terrain](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| M6 | [Layers button: Traffic and Cycling details](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| M7 | [Tap a place on the map to open its card](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No tappable places on the map; the tap opened no card, and the dot covers the 'My location' label |
| M8 | [Long-press to drop a pin: address, Directions, Save, Share](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | **no** | yes | yes | yes | **no** | **no** | ✗ | The card shows only the word 'Coordinates': no address and no coordinate values |
| M9 | [Dark mode, from the phone or from Settings](https://mobbin.com/flows/5da42400-a8dd-4ca1-88ca-098a1af773c6) | 4 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | The app stays fully light when the phone is in dark mode; only the system bars turn dark |

### Search

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 | [Tap the search bar: recent searches, Home and Work before typing](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | A tap on the search bar shows nothing: no recent searches, no Home, no Work |
| S2 | [Type part of a name: suggestions with icon, address and distance; tap one](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | **no** | yes | yes | **no** | **no** | **no** | ✗ | First results are in Florence, Italy; near results come about 7 s later; opening one is not shown |
| S3 | [Search a brand (Starbucks, Apple Store): pins on the map and a list](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 2 | **no** | **no** | yes | **no** | **no** | yes | ✗ | The map does not move to the results, so no pin is visible; Starbucks took 3.5 s; only two rows fit |
| S4 | [Tap a category chip (Restaurants, Coffee, Gas)](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 1 | **no** | yes | **no** | **no** | **no** | **no** | ✗ | Coffee says 'Nothing found' although the app itself finds a Starbucks at 1.15 km; it needs more taps |
| S5 | [Filter and sort the results: Open now, distance, kind](https://mobbin.com/flows/5c63cbee-0046-4e56-aa75-d998c39fb28d) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Coffee near me finds nothing, so no filter or sort control shows or is used |
| S6 | [Move the map, then Search this area](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | **no** | yes | yes | yes | **no** | **no** | ✗ | The button works, but the search finds nothing and the sheet stays empty |
| S7 | [Search a street address](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | **no** | **no** | **no** | **no** | **no** | yes | ✗ | No result after 21 s of 'Searching'; the address list shows only at the start of the next recording |
| S8 | [Search a city: its outline area, Directions, Download offline map](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | The city is not found: 'Park City' gives a ski resort office and a wellness center in Salt Lake City |
| S9 | [Search by voice](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | **no** | yes | **no** | **no** | **no** | **no** | ✗ | Stops at the microphone permission; no listening screen and no voice result shown |

### Place card

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | [Read a place: name, kind, open or closed, address, phone, website, drive time](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No place card opened; the list says 'No matching places' above eight matches, and the park itself is missing |
| P2 | [Pull the card up to full height and down to close it](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Only a results list was pulled up; no place card at full height, and no pull down to close |
| P3 | [See the hours of the week](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Only 'Closed, opens tomorrow 7 AM' shows; the hours of the week are never shown |
| P4 | [Call and open the website](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| P5 | [Share a place as a link](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Share copies raw coordinates and address text; no link and no share sheet |
| P6 | [More: Add label, Download offline map, Set as parking location](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Directions

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| D1 | [Directions from my location to a place](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | **no** | yes | **no** | **no** | yes | ✗ | The route took 21.9 s for 4.6 km; the card said 6 min but the route says 9 min; recording does not show the job |
| D2 | [Change the start and the destination in the two fields; swap](https://mobbin.com/flows/a83a1a58-dfc3-4e59-a9aa-7d24ae30a738) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | Only 'Choose a starting point' opens; no change of start or destination and no swap shown |
| D3 | [Compare drive, transit, walk and bike times in one row](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 0 | **no** | **no** | yes | **no** | **no** | yes | ✗ | No transit time in the row; the recording does not show the job |
| D4 | [Choose another route on the map; each shows its time](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| D5 | [Add a stop, order the stops](https://mobbin.com/flows/bbaabf92-6f06-47c2-901b-f7e816d48f0e) | 3 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| D6 | [Route options: avoid tolls, highways, ferries](https://mobbin.com/flows/a342b30e-819d-4bfb-bf5e-b41a44adb4ed) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No route options: tolls, highways and ferries cannot be avoided |
| D7 | [Set a depart or arrive time](https://mobbin.com/flows/cc8bf59c-89b1-44c8-8f90-292d2542c526) | 4 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| D8 | [Read the steps](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | yes | yes | yes | **no** | **no** | yes | ✗ | First turns have no street name, and only four steps fit above the tab bar; recording does not show the job |
| D9 | [Preview the route step by step](https://mobbin.com/flows/94267441-afa5-46c2-9360-869df4483fa9) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| D10 | [Transit route: lines, transfers, times](https://mobbin.com/flows/cee1948d-802a-4d78-b7eb-2110d49e52fc) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| D11 | [A route in town in under 5 s, 80 km in under 15 s](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Drive

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| G1 | [Start: turn banner, Then, map tilted and heading up, time and Exit bar](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G2 | [Voice in time for the whole drive (Provo to Salt Lake City, 74 km)](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G3 | [Lanes for the turn](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G4 | [Speed and speed limit](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G5 | [Miss a turn: a new route at once](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G6 | [Search along the route and add a stop](https://mobbin.com/flows/bf9d3e63-8348-404e-aa5a-6b13d21ae74b) | 4 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G7 | [Report police, a crash, a hazard](https://mobbin.com/flows/43be898e-75de-4464-a7c2-621404aa0b27) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G8 | [See and hear police, crashes and cameras ahead](https://mobbin.com/flows/814e0239-1624-47d5-93de-df6d0dd40398) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G9 | [Traffic on the route and a faster route](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G10 | [Pull up the bar: report, share trip, search, preview, directions, settings](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G11 | [Share trip progress until I arrive](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G12 | [Mute, move the map, Re-centre](https://mobbin.com/flows/bf7ec211-72de-4b40-b431-2b12ed41a204) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G13 | [Arrive: the side, parking nearby, Done](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| G14 | [Next turn on the lock screen](https://mobbin.com/flows/76379bad-c786-49fe-949d-bc5dfb70553e) | 0 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Walk and bike

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| W1 | [Walk directions: dotted line, time, flat or hilly; the same length from streamed and downloaded maps](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| W2 | [Walk guidance with voice, screen locked, off-route warning (one offline hike)](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| W3 | [Bike route and guidance](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 1 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Saved and history

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| L1 | [Save a place to a list](https://mobbin.com/flows/fcd1f02e-80a9-421a-8078-996a8eb13b7c) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | After Save, the card still shows 'Save': no list choice and no sign that the place was saved |
| L2 | [You tab: lists, recent places, timeline](https://mobbin.com/flows/87956590-b25c-4980-92dc-d5e172c96552) | 1 | **no** | **no** | yes | yes | **no** | yes | ✗ | Recent places and a timeline are missing from the tab; only two lists show |
| L3 | [Make, edit and delete a list](https://mobbin.com/flows/c2de7af3-db92-4b74-8112-1b0450f54c19) | 4 | **no** | **no** | **no** | **no** | **no** | yes | ✗ | Only making a list is shown; edit and delete are not shown |
| L4 | [Open a list on the map; remove a place from it](https://mobbin.com/flows/283398e6-89df-4e79-b2c5-3befa7cdb274) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | The list opens, but it is not shown on the map and no place is removed; the place is named by raw coordinates |
| L5 | [Share a list](https://mobbin.com/flows/a9e6ee32-f145-4883-83cf-c6f0dabdfe88) | 3 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| L6 | [Timeline: a day of my own path and stops, choose the day, delete it](https://mobbin.com/flows/779aac73-d150-4c01-b923-aed5aea0b8f2) | 3 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Offline

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| O1 | [Download the map I see or a named area, with its size](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |
| O2 | [See, update and delete downloads](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording; five downloads with the same name 'Route map', no update, and no delete for each one |
| O3 | [Search and get directions with no network](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording: the job was not found in the app or not reached |

### Share, account, safety

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| A1 | [Share my location: person, time, start and stop](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | **no** | **no** | **no** | **no** | **no** | **no** | ✗ | No recording; 'Sharing status unavailable', and person, time, start and stop are not shown |
| A2 | [Account menu: timeline, sharing, offline maps, settings, help](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 1 | **no** | **no** | yes | **no** | **no** | **no** | ✗ | No recording; the menu has no timeline, location sharing or help entry |
| A3 | [Settings: short groups, each opens its own page](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 2 | **no** | **no** | yes | **no** | **no** | **no** | ✗ | No recording; one mixed list of technical switches and long text, not short groups with their own pages |
| A4 | SOS one tap from the map (safety set; Google Maps has none) | 1 | **no** | yes | yes | **no** | **no** | yes | ✗ | No recording; the SOS sheet needs one more tap and a 3 s hold, and its contacts row is cut off |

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
