// hemp: mr-map:scenario/OpenMap
// Your timeline (timeline.js): off until turned on, a day's stops and moves, delete a day. Synthetic points only.
spec({server:false})
const base = "/files/component/mr-map/"
browser.runInPage({scripts: [base+"android/offline/timeline.js"], test: base+"test/client/pages/Timeline.page.js"})
