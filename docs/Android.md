# MR Map on Android

MR Map is a private alternative to Google Maps. Search for an address, a business or a trail by name.
Use one map for the drive to the trailhead and the hike beyond it.

## Download maps before a trip

1. Install the APK from [MR Map releases](https://github.com/moqui/mr-map/releases/latest). These steps cover v0.1.35.
2. Open **Menu → Offline maps**. Search for a region and download it over Wi-Fi. Large regions can use several gigabytes.
3. Choose **Maps → Download walking section**. Center the square over your trail and choose a size.
4. Tap **Download**. Wait for **Available offline**. Add adjacent sections if the trail crosses the edge.
5. Switch to airplane mode. Check that you can find your destination and open the whole route.

## Search for an address or place

Enter a house number and street name, or type a business name followed by its city.
Pan the map and tap **Search this area** to see nearby places.
Results depend on the addresses and places in the selected map.

## Drive to a trailhead

1. Search for the trail. Select **Trailheads** if available.
2. Choose an entrance. Tap **Directions → Drive**.
3. Check the route and turn list under **Steps**. Tap **Start** for guidance.

The preview uses mapped road rules. Driving navigation still needs field verification.

## Navigate in the backcountry

Select a named trail and tap **Follow trail**, or use **Plan hike** to draw a route.
Check the distance and elevation profile. Choose **Use route** for a route you planned.
Review the highlighted path before starting. Missing trail sections need more map coverage.
Use **Record** to save a private track. Open a saved track to follow it or export a GPX file.

## What leaves your phone

- **Search** — Your phone searches installed maps and cached tiles. **Search server** sends your query to your server and its search provider.
- **Map browsing** — By default, MR Map fetches missing tiles from OpenFreeMap and from Overture’s public S3 bucket. Satellite and Terrain read USGS, EOX and AWS Terrain Tiles. Requests reveal the general area to the host.
- **Offline maps** — Turn off **Menu → Settings → Offline maps → Stream map** to stop automatic tile requests. Region downloads use Overture’s catalog and data files. Elevation comes from Copernicus.
- **Voice** — Android downloads speech models from GitHub automatically on an unmetered connection. Voice search then works offline.
- **Location** — Joining a circle does not share your location. In **People**, choose who can see your position, for how long and at what precision.
- **History** — Use **You → Clear** to clear the recent places, and **Menu → Your timeline** to delete a day or all of your timeline. Removing a map leaves pins and history on your phone.

See [build instructions](../README.md#build-from-source).
