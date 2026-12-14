# Nearby place search

[Requirement rnear](../hemp/requirements.xml) · [Choose a stop](../hemp/story/ChooseStop.xml) · [Acceptance scenarios](../hemp/scenario/ChooseStop.xml)

A traveler wants coffee near their current position or a restaurant near a later stop.

1. Choose Coffee, Restaurants or Trails. Keep marked trailheads separate from path results. Accept common names for each category in the search box.
2. Let the traveler search by business name or another category in the same area.
3. Offer the GPS position or map center. Keep the center fixed when the traveler adjusts the radius.
4. Start at 1 km. Offer 500 m and 2 km. Show the nearest 24 matches with straight-line distances and numbered pins.
5. After a pan, let the traveler repeat the query at the new center.
6. Open the same place card from a pin or a list entry. Keep Directions, Save and Share available.

## Acceptance

- Work in airplane mode using the active map’s Overture places. Never send the query or GPS position to a search provider.
- Include cafés and coffee shops. Include restaurant subcategories. Exclude streets, addresses and unrelated businesses.
- Apply the distance limit before the result cap. Include matches exactly on the boundary.
- With no GPS permission, support the map center. Outside street coverage, offer a download.
- Show the map limit when the circle crosses a boundary. Do not fill empty results with places from another city.
- Verify that a saved map still works after an upgrade. Check the phone layout and a route from a result.

Hours, ratings and live availability require additional data. Walking distance comes from Directions.
