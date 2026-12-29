// hemp: mr-map:scenario/OpenMap
// The drawn map (tileset.js, glmap.js): downloaded tiles and walking maps as the display tiles, the tile order, the
// style's layers in light, dark, satellite and terrain, and the icons.
spec({server:false})
const base = "/files/component/mr-map/"
browser.runInPage({
    scripts: [...["regions","places","engine","navigation","reader","download","tiles","stream","modes","tileset","glmap"].map(f=>base+"android/offline/"+f+".js")],
    test: base+"test/client/pages/MapDraw.page.js"
})
