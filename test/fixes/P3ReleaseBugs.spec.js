spec({server:false})
const base = "/files/component/mr-map/"
const app = ["telemetry","regions","places","hours","engine","navigation","reader","download","tiles","stream","overview","journey","dem","terrain","plan","track","gpx","modes","drive","discovery","tripcheck","compass","bookmarks"].map(f=>base+"android/offline/"+f+".js")
browser.runInPage({
    styles: ["/libs/material-symbols/outlined.css", base+"android/offline/map.css"],
    scripts: [base+"test/journeys/support/host.js", base+"test/client/pages/StarterFiles.js", base+"test/client/pages/TransferPort.js", ...app.slice(0,10), base+"test/client/pages/SearchPort.js", ...app.slice(10), base+"android/offline/main.js"],
    test: base+"test/fixes/P3ReleaseBugs.page.js"
})
