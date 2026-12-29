# Google Maps parity

Phase 1 of the [parity loop](../parity-loop.md): its columns, pass rules and stop rule. 65 possible jobs, from the
Google Maps flows on Mobbin (each job links to its flow). A reviewer with no build context scores each round from the
screen recordings and side-by-side images. The cells show the last round; "Pass by round" shows every round, first to last.

Test places are public. The positions are synthetic. The recordings and the reference images stay on the build machine.


### Map

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| M1 | [Open the app: the map is on me](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 0 | — | — | — | — | — | — | — |  |
| M2 | [Read the map: roads by class, names, road numbers, places with icons, towns](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 0 | — | — | — | — | — | — | — |  |
| M3 | [Pan, pinch, double-tap, two-finger rotate; the compass turns north up](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 1 | — | — | — | — | — | — | — |  |
| M4 | [Locate me; a second tap turns the map to my heading](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |
| M5 | [Layers button: map type Default, Satellite, Terrain](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | — | — | — | — | — | — | — |  |
| M6 | [Layers button: Traffic and Cycling details](https://mobbin.com/flows/3c58581b-79ce-478c-9e2a-cab8039b7d2c) | 2 | — | — | — | — | — | — | — |  |
| M7 | [Tap a place on the map to open its card](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |
| M8 | [Long-press to drop a pin: address, Directions, Save, Share](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |
| M9 | [Dark mode, from the phone or from Settings](https://mobbin.com/flows/5da42400-a8dd-4ca1-88ca-098a1af773c6) | 4 | — | — | — | — | — | — | — |  |

### Search

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 | [Tap the search bar: recent searches, Home and Work before typing](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 1 | — | — | — | — | — | — | — |  |
| S2 | [Type part of a name: suggestions with icon, address and distance; tap one](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | — | — | — | — | — | — | — |  |
| S3 | [Search a brand (Starbucks, Apple Store): pins on the map and a list](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 2 | — | — | — | — | — | — | — |  |
| S4 | [Tap a category chip (Restaurants, Coffee, Gas)](https://mobbin.com/flows/fc8dfce3-bd09-4346-9a97-441f0948cf53) | 1 | — | — | — | — | — | — | — |  |
| S5 | [Filter and sort the results: Open now, distance, kind](https://mobbin.com/flows/5c63cbee-0046-4e56-aa75-d998c39fb28d) | 2 | — | — | — | — | — | — | — |  |
| S6 | [Move the map, then Search this area](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | — | — | — | — | — | — | — |  |
| S7 | [Search a street address](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | — | — | — | — | — | — | — |  |
| S8 | [Search a city: its outline area, Directions, Download offline map](https://mobbin.com/flows/fe70e635-ae6d-4fca-a522-7718ea42a735) | 2 | — | — | — | — | — | — | — |  |
| S9 | [Search by voice](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |

### Place card

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | [Read a place: name, kind, open or closed, address, phone, website, drive time](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | — | — | — | — | — | — | — |  |
| P2 | [Pull the card up to full height and down to close it](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | — | — | — | — | — | — | — |  |
| P3 | [See the hours of the week](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | — | — | — | — | — | — | — |  |
| P4 | [Call and open the website](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 1 | — | — | — | — | — | — | — |  |
| P5 | [Share a place as a link](https://mobbin.com/flows/90901e7a-e253-4f27-87d2-030152754fd4) | 2 | — | — | — | — | — | — | — |  |
| P6 | [More: Add label, Download offline map, Set as parking location](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | — | — | — | — | — | — | — |  |

### Directions

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| D1 | [Directions from my location to a place](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |
| D2 | [Change the start and the destination in the two fields; swap](https://mobbin.com/flows/a83a1a58-dfc3-4e59-a9aa-7d24ae30a738) | 2 | — | — | — | — | — | — | — |  |
| D3 | [Compare drive, transit, walk and bike times in one row](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 0 | — | — | — | — | — | — | — |  |
| D4 | [Choose another route on the map; each shows its time](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | — | — | — | — | — | — | — |  |
| D5 | [Add a stop, order the stops](https://mobbin.com/flows/bbaabf92-6f06-47c2-901b-f7e816d48f0e) | 3 | — | — | — | — | — | — | — |  |
| D6 | [Route options: avoid tolls, highways, ferries](https://mobbin.com/flows/a342b30e-819d-4bfb-bf5e-b41a44adb4ed) | 2 | — | — | — | — | — | — | — |  |
| D7 | [Set a depart or arrive time](https://mobbin.com/flows/cc8bf59c-89b1-44c8-8f90-292d2542c526) | 4 | — | — | — | — | — | — | — |  |
| D8 | [Read the steps](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 1 | — | — | — | — | — | — | — |  |
| D9 | [Preview the route step by step](https://mobbin.com/flows/94267441-afa5-46c2-9360-869df4483fa9) | 1 | — | — | — | — | — | — | — |  |
| D10 | [Transit route: lines, transfers, times](https://mobbin.com/flows/cee1948d-802a-4d78-b7eb-2110d49e52fc) | 1 | — | — | — | — | — | — | — |  |
| D11 | [A route in town in under 5 s, 80 km in under 15 s](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) | 0 | — | — | — | — | — | — | — |  |

### Drive

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| G1 | [Start: turn banner, Then, map tilted and heading up, time and Exit bar](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 1 | — | — | — | — | — | — | — |  |
| G2 | [Voice in time for the whole drive (Provo to Salt Lake City, 74 km)](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | — | — | — | — | — | — | — |  |
| G3 | [Lanes for the turn](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | — | — | — | — | — | — | — |  |
| G4 | [Speed and speed limit](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | — | — | — | — | — | — | — |  |
| G5 | [Miss a turn: a new route at once](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) | 0 | — | — | — | — | — | — | — |  |
| G6 | [Search along the route and add a stop](https://mobbin.com/flows/bf9d3e63-8348-404e-aa5a-6b13d21ae74b) | 4 | — | — | — | — | — | — | — |  |
| G7 | [Report police, a crash, a hazard](https://mobbin.com/flows/43be898e-75de-4464-a7c2-621404aa0b27) | 2 | — | — | — | — | — | — | — |  |
| G8 | [See and hear police, crashes and cameras ahead](https://mobbin.com/flows/814e0239-1624-47d5-93de-df6d0dd40398) | 0 | — | — | — | — | — | — | — |  |
| G9 | [Traffic on the route and a faster route](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | — | — | — | — | — | — | — |  |
| G10 | [Pull up the bar: report, share trip, search, preview, directions, settings](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 1 | — | — | — | — | — | — | — |  |
| G11 | [Share trip progress until I arrive](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | — | — | — | — | — | — | — |  |
| G12 | [Mute, move the map, Re-centre](https://mobbin.com/flows/bf7ec211-72de-4b40-b431-2b12ed41a204) | 1 | — | — | — | — | — | — | — |  |
| G13 | [Arrive: the side, parking nearby, Done](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) | 1 | — | — | — | — | — | — | — |  |
| G14 | [Next turn on the lock screen](https://mobbin.com/flows/76379bad-c786-49fe-949d-bc5dfb70553e) | 0 | — | — | — | — | — | — | — |  |

### Walk and bike

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| W1 | [Walk directions: dotted line, time, flat or hilly; the same length from streamed and downloaded maps](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | — | — | — | — | — | — | — |  |
| W2 | [Walk guidance with voice, screen locked, off-route warning (one offline hike)](https://mobbin.com/flows/05f1574a-9cf2-4125-94ec-01600f20119a) | 1 | — | — | — | — | — | — | — |  |
| W3 | [Bike route and guidance](https://mobbin.com/flows/19a30b93-bc4f-48f9-bc5f-93ee8c39e80a) | 1 | — | — | — | — | — | — | — |  |

### Saved and history

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| L1 | [Save a place to a list](https://mobbin.com/flows/fcd1f02e-80a9-421a-8078-996a8eb13b7c) | 2 | — | — | — | — | — | — | — |  |
| L2 | [You tab: lists, recent places, timeline](https://mobbin.com/flows/87956590-b25c-4980-92dc-d5e172c96552) | 1 | — | — | — | — | — | — | — |  |
| L3 | [Make, edit and delete a list](https://mobbin.com/flows/c2de7af3-db92-4b74-8112-1b0450f54c19) | 4 | — | — | — | — | — | — | — |  |
| L4 | [Open a list on the map; remove a place from it](https://mobbin.com/flows/283398e6-89df-4e79-b2c5-3befa7cdb274) | 2 | — | — | — | — | — | — | — |  |
| L5 | [Share a list](https://mobbin.com/flows/a9e6ee32-f145-4883-83cf-c6f0dabdfe88) | 3 | — | — | — | — | — | — | — |  |
| L6 | [Timeline: a day of my own path and stops, choose the day, delete it](https://mobbin.com/flows/779aac73-d150-4c01-b923-aed5aea0b8f2) | 3 | — | — | — | — | — | — | — |  |

### Offline

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| O1 | [Download the map I see or a named area, with its size](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | — | — | — | — | — | — | — |  |
| O2 | [See, update and delete downloads](https://mobbin.com/flows/4e3a1b54-4606-4ffb-b02d-faea984fb655) | 3 | — | — | — | — | — | — | — |  |
| O3 | [Search and get directions with no network](https://mobbin.com/flows/b4a17018-73a1-4d86-90d6-1e1b8fc17913) | 2 | — | — | — | — | — | — | — |  |

### Share, account, safety

| # | Job | Google taps | Works | Same path | Taps | Speed | Looks right | Result right | Pass by round | Open point |
|---|---|---|---|---|---|---|---|---|---|---|
| A1 | [Share my location: person, time, start and stop](https://mobbin.com/flows/5f107612-f7c4-4640-b485-1ec3aab495dc) | 4 | — | — | — | — | — | — | — |  |
| A2 | [Account menu: timeline, sharing, offline maps, settings, help](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 1 | — | — | — | — | — | — | — |  |
| A3 | [Settings: short groups, each opens its own page](https://mobbin.com/flows/4c001128-5ce7-4017-a2b2-0400c20f6d82) | 2 | — | — | — | — | — | — | — |  |
| A4 | SOS one tap from the map (safety set; Google Maps has none) | 1 | — | — | — | — | — | — | — |  |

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
