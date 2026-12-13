# MR Map product goal

Replace Organic Maps, Google Maps and Paralino with one beautiful MR Moqui app.
Give each distinct capability one home. Preserve the user's trip as they move between tasks.

**The defining trip.** Find a trailhead by name. Save it, invite a friend and send the meeting point.
Drive there with spoken directions. Continue on foot without signal. Record the hike.
Let the friend see the latest shared position and its age. Reconnect, stop sharing and replay the hike privately.

## Offline release requirement

Download a region once. Restart the phone with all network access disabled.
Open the map, search addresses and trails, save places, plan and change routes, hear guidance and record the trip locally.
Keep personal history readable. Show the age of remote reports and the actual delivery state of outgoing messages.
Check the [release review](gaps.md) before treating any of these capabilities as complete.

## One interface

The map fills the screen. Keep the search field above it and a thumb-reachable panel below.
Use **Explore**, **Saved** and **People** to change the panel. Preserve the map position, selected place and trip.
A link to Circles opens People with the right circle selected.

- Use warm, pale land, deep blue water and quiet labels. Reserve a strong blue line for the active route.
  Use a white outline around the route and avatars. Use text and symbols for stale positions and hazards.
- Show one primary action per selection. Tapping a café opens its details. Tapping a friend shows their last report.
  Both offer Directions through the same route planner. Show the destination time when routing to a last known position.
- During guidance, give the next turn and arrival time priority. Collapse other details. Keep active sharing and Stop visible.
  Keep SOS reachable with a clear cancel action. Never cover a turn with an alert.
- Let speech and touch use the same commands and confirmations. Distinguish Send place, Share trip progress and Share live location.
  Never infer consent from a saved place, a route, an invitation or a recorded track.
- Use a dark palette at night. Review light and dark screens together at phone and tablet widths.
  Check large text, screen reader order, one-handed use, empty results, lost signal and denied permissions.

## Coverage to implement

Compare [Organic Maps](https://organicmaps.app/), [Google Maps](https://support.google.com/maps/?hl=en)
and [Paralino](https://paralino.com/). This inventory starts the comparison. It does not certify full parity.

| Shared capability | What the person can do | Acceptance example |
| --- | --- | --- |
| Find | Search addresses, coordinates, categories, nearby places, saved items and authorized people by text or voice. Filter by hours and accessibility. | Find an open café along a route. Show one result for the same café across data sources. Keep separate branches distinct. |
| Explore | Switch terrain, contour, cycle, trail, transit, traffic, satellite, indoor and street imagery layers. Measure distances. | Inspect a trail's climb and water stops. Switch layers without losing the trailhead. |
| Place details | Read hours, contact details, menus, photos, reviews and accessibility information. Call, book, save, share or correct the place. | Open the same place from search, a shared link and Saved. See the same correction and saved state. |
| Plan | Compare driving, walking, cycling, hiking and transit. Consider traffic, delays, tolls, vehicle needs, charging and accessible transfers. Optimize multiple stops. | Add a stop, reorder it and compare arrival times. Keep the destination and selected travel mode. |
| Navigate | Follow spoken turns, lane guidance, alternatives and reroutes. Report incidents, save parking and use vehicle displays. | Miss a turn offline. Hear the revised instruction. Recover the parked car after the walk. |
| Offline maps | Download, update and remove regions. Check coverage, size and freshness. Search and navigate across borders. | Restart in airplane mode. Find an address, calculate a new route across downloaded regions and follow it by voice. |
| Saved and recorded trips | Save lists, bookmarks and routes. Record tracks and statistics. Replay, edit, sync, export and delete history. | Import saved places and exchange GPX, KML/KMZ and GeoJSON tracks. Check geometry and timestamps after export. |
| People | Invite circles, share temporarily or continuously, choose precision and device details, use privacy zones, check in and receive place or battery alerts. | Lock and restart the phone. Verify updates on a second account. Pause and verify that subsequent points stay private. |
| Privacy | Control each audience, device, retention period and notification. Encrypt shared positions end to end. | Revoke a device and remove a member. Verify that neither can read subsequent reports. Check that the server cannot read positions. |
| Emergency | Contact chosen people with position, time, accuracy and a trail. Show the actual delivery state per channel. | Test with consenting recipients. With no signal, show pending. Restore service and verify receipt. Test SMS separately with the server down. |
| Community | Publish edits, photos, ratings and reports. Manage public identity, visibility, moderation and removal. | Publish a place correction with a test profile. Verify that no private trip, circle or location history appears. |

## How to decide whether the app succeeds

1. Compare each reference task by platform and region. Record its source, equivalent MR Map action, HEMP story, Chisel todo and evidence.
2. Merge tasks only when intent, permissions and results match. Keep public contributions separate from private data.
3. Use Overture as the base. Identify providers and usage rights for transit, traffic, imagery, business listings and booking.
   Record missing coverage as a gap. Label cached information with its age. Never present it as live.
4. Run the defining trip on two phones with separate accounts. Verify that no destination needs re-entry or duplicate saving.
   Confirm the friend sees the last report time during signal loss. Verify ordered recovery without duplicate points.
5. Review real screens for the same trip in daylight, darkness and large text. Check that labels remain readable and controls never overlap.
   Ask a first-time user to find a place, navigate, identify the audience and stop sharing without coaching.
6. Record observed results against [the technical checks](initial-design.md#8-checks-the-trust-bar-in-numbers).
   Mark missing or untested capabilities explicitly. A passing Circles feature covers only part of People.
