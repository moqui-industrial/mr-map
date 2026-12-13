// A new circle is available to the map as a target. Leaving removes it again.
// This walk writes only to an isolated fixture server.
feature("The map offers a newly created circle until the creator leaves", {
    expect() {
        if (!/^http:\/\/127\.0\.0\.1:/.test(server.url)) skip("Requires a local fixture server")
        const s = session({user: "john.doe"})
        const root = "/apps/Map/"
        const name = "Garden walk " + Date.now()
        const targets = () => s.get(root + "Explore/shareTargets", {accept: "json"}).json()
        const membership = s.get(root + "Circles")
        membership.status == 200
        const created = s.post(root + "Circles/createCircle", {form: {roomName: name}})
        created.status < 400
        const found = (targets().rooms || []).find(room => room.label === name)
        !!found
        const shares = () => s.get(root + "Explore/locationShares", {accept: "json"}).json().locationShares
        const start = () => s.post(root + "Explore/createShare", {accept: "json", form: {
            audience: JSON.stringify([{audienceTypeEnumId: "LsaChatRoom", chatRoomId: found.value}]),
            precisionEnumId: "LspApproximate", thruDate: String(Date.now() + 3600000)
        }}).json()
        const share = start()
        share.applied == true
        const mine = shares().find(item => item.shareId === share.shareId)
        mine.approximate == true
        mine.audience.length == 1
        mine.audience[0].name == name
        const left = s.post(root + "Circles/leave", {form: {chatRoomId: found.value}})
        left.status < 400
        !shares().some(item => item.shareId === share.shareId)
        start().applied == false
        !(targets().rooms || []).some(room => room.value === found.value)
    }
})
