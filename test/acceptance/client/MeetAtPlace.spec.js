// hemp: mr-map:scenario/MeetAtPlace
// Use the mounted screen and its real Saved transition. Stub only the OS share sheet.
feature("Choose a meeting point without sending a search or starting live sharing", {
    expect() {
        const page = browser.newPage({user: "john.doe", viewport: {width: 390, height: 844}})
        page.allowProblems(/response: 404 Not Found .*\/apps\/Commons\/Settings\/Account\/userPhoto\?userId=EX_JOHN_DOE$/)
        page.goto("/qapps/Map/Explore").status == 200
        page.waitFor("!!document.getElementById('MapsBrowseMap')", {timeout: 5})
        const result = page.evaluate(`(async () => {
            function find(node) {
                if (!node) return null
                const c = node.component
                if (c) return c.type.name === "MapsBrowse" ? c.proxy : find(c.subTree)
                return Array.isArray(node.children) && node.children.map(find).find(Boolean)
            }
            const vm = find(moqui.webrootVue.$.subTree)
            const map = vm.$refs.map
            const before = JSON.stringify(vm.locationShares.map(x => x.shareId))
            const requests = []
            const request = vm.request
            vm.request = (name, params) => { requests.push(name); return request(name, params) }
            let shared
            Object.defineProperty(navigator, "share", {configurable: true, value: async data => { shared = data }})
            vm.query = '0, -105.25'
            document.getElementById('MapsSearchButton').click()
            await vm.$nextTick()
            const first = vm.marker
            vm.query = '91, 181'
            vm.runSearch()
            const refused = !!vm.searchNote && vm.marker === first
            await vm.openTab('views')
            const saved = vm.panel === 'views' && !vm.placesNote.includes('Could not')
            document.getElementById('MapsLiveButton').click()
            await vm.$nextTick()
            const people = !!document.getElementById('MapsShareLocation')
            document.getElementById('MapsExploreButton').click()
            await vm.$nextTick()
            await vm.sharePoint(vm.selected)
            const dock = document.getElementById('MapsExploreButton').getBoundingClientRect()
            return {refused, saved, people, payload: JSON.stringify(shared), same: vm.$refs.map === map,
                local: !requests.includes('search') && requests.includes('savedPlaces'),
                visible: dock.bottom <= innerHeight && dock.left >= 0,
                private: before === JSON.stringify(vm.locationShares.map(x => x.shareId)) && !vm.shareShown}
        })()`)
        result.refused == true
        result.saved == true
        result.people == true
        result.same == true
        result.local == true
        result.visible == true
        result.private == true
        result.payload == JSON.stringify({text: "0.00000, -105.25000"})
    }
})
