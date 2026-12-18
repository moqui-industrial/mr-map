# Drive to a place nearby

The user is in a car. The user must find a place nearby, drive to it, hear each turn in time, and know about traffic,
crashes, police and closures. The reference is Google Maps (Mobbin flows below). Every step must work for any location.

## The flow

| # | Step | Expected result | Mobbin reference |
|---|---|---|---|
| 1 | Open the app | The map opens on the current position, heading up. The search bar and the category chips (Gas, Food, Coffee, Grocery, Parking, EV charging) show. | [Drive](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) |
| 2 | Search by voice or text | The microphone works hands-free. Results come while typing: nearby places first, sorted by drive time, with open now, address and drive time. | [Get directions](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) |
| 3 | Tap a result | The place card shows the name, category, address, hours, drive time, and the Directions and Start buttons. | [Get directions](https://mobbin.com/flows/865170fa-de05-4af6-bab4-f2943e11bb13) |
| 4 | Directions | Drive is the default mode when the phone moves at car speed or the trip is over 2 km. The sheet shows the time, distance, arrival time and "via <road>". Up to 3 routes show on the map, each with its time. A tap on the map selects a route. Options: avoid highways, avoid tolls, avoid unpaved. | [Drive](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95), [Route preview](https://mobbin.com/flows/94267441-afa5-46c2-9360-869df4483fa9) |
| 5 | Start | One tap starts guidance. The map tilts, follows the car heading up, and zooms by speed. | [Starting navigation](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) |
| 6 | During the drive | Top banner: the turn arrow, the distance to the turn, the street name, the lanes to use, and "Then" with the next turn. Bottom bar: time left, distance left, arrival time, and Exit. The current speed and the speed limit show, red over the limit. Buttons: search along route, mute, report, overview, recenter. | [Starting navigation](https://mobbin.com/flows/d86212fa-6491-479f-bd6a-b641182430e8) |
| 7 | Voice at the right moment | Cues by time, not by fixed distance, from the speed (Organic Maps `turns_notification_manager.cpp`): a first cue about 20–30 s before the turn ("In 800 m, turn right onto X"), a second cue about 5–8 s before ("Turn right now"). On a highway, an extra early cue about 2 km before an exit, with the lane. Two close turns are spoken together ("Turn left, then turn right"). Cues duck other audio and play over Bluetooth with the screen locked. A cue is never late: when the GPS is late, the app uses the expected position. | — |
| 8 | Missed turn | The app finds a new route within 3 s of leaving the route, and says "Rerouting". It never sends the car back with a U-turn when a forward route exists. | — |
| 9 | Search along the route | Gas, food, coffee, rest stops along the route, with the detour time ("+4 min"). "Add stop" adds a via point and keeps guidance on. | [Searching along route](https://mobbin.com/flows/bf9d3e63-8348-404e-aa5a-6b13d21ae74b), [Adding a stop](https://mobbin.com/flows/bbaabf92-6f06-47c2-901b-f7e816d48f0e) |
| 10 | Traffic | The route line is colored by traffic speed (green, orange, red) where data exists. The arrival time uses traffic. A faster route found during the drive is offered ("Faster route, saves 6 min"), and one tap takes it. Where there is no traffic data, the app says so and uses road speeds. | [Drive](https://mobbin.com/flows/7311aba7-b5eb-4614-9fda-a3e820206a95) |
| 11 | Reports: police, crash, hazard, closure, speed camera | Icons on the map and on the route. The voice says "Police reported ahead, 1 km" and "Crash ahead". The card shows the type, the age, and "N people confirmed". A one-tap report while driving, with large buttons. "Still there?" asks to confirm or clear a report the car passes. Old reports expire. | [Adding a report](https://mobbin.com/flows/43be898e-75de-4464-a7c2-621404aa0b27), [Report detail](https://mobbin.com/flows/814e0239-1624-47d5-93de-df6d0dd40398) |
| 12 | Arrive | "Your destination is on the right". The app offers parking nearby, and ends guidance. | — |
| 13 | Lock screen | A notification shows the next turn and the arrival time. Guidance goes on with the screen off. | [Live Activities](https://mobbin.com/flows/76379bad-c786-49fe-949d-bc5dfb70553e) |

## Data sources

- **Routes:** Overture transportation (car access, one-way, speed limits, turn restrictions), on the phone, offline.
- **Traffic speed:** anonymous speeds from MR Map phones that opt in, sent to the user's server in coarse road segments, with no account link. Public road-agency feeds (state DOT and 511 feeds: incidents, closures, road work) where they are open. A paid traffic provider only as an optional server setting with its own key.
- **Police, crash, hazard, camera:** reports from MR Map users through the user's server, plus the road-agency incident feeds.
- **Offline:** routes, search and voice work with no network. Traffic and reports need a network, and the app shows the age of the data.

## Acceptance

Each step 1–13 passes on the Android emulator with a simulated drive (synthetic GPS at car speed, a synthetic or public test area), with a screenshot and, for voice, the audio log with the time of each cue against the time of the turn. Every cue comes 4–30 s before its turn at the test speed. Then a test on a real phone in a real car.
