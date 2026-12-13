// hemp: mr-map:scenario/ShareWithCircle
// Exercise service rules with distinct accounts. Framework specs cover the underlying member EECA.
const shared = {}
function as(person, params) {
    ec.user.internalLoginUser("map.case." + person)
    // This spec isolates the services' membership rules from the screen's inherited grant.
    try {
        const service = "mr.map.CircleServices." + (params ? "update#Circle" : "find#MyCircles")
        const out = ec.service.sync().name(service).parameters(params || {}).requireNewTransaction(true).disableAuthz().call() || {}
        return {out, refused: ec.message.hasError()}
    } finally {
        ec.message.clearErrors()
        ec.user.logoutUser()
    }
}

spec({
    setupSpec() {
        ec.artifactExecution.disableAuthz()
        ec.entity.makeDataLoader().location("component://mr-map/test/data/CircleCases.xml").load()
        ec.artifactExecution.enableAuthz()
    }
})
feature("Circle membership requires the named recipient to accept a current invitation", {
    when() {
        const id = as("lake", {operation: "create", roomName: "Trail crew"}).out.circleId
        shared.id = id
        shared.owner = as("lake").out.circles
        shared.outsider = as("kit", {operation: "invite", chatRoomId: id, invitee: "MAP_CASE_JO"})
        const invitation = as("lake", {operation: "invite", chatRoomId: id, invitee: "MAP_CASE_JO"}).out.invitationId
        shared.invitation = invitation
        shared.pending = as("jo").out
        const accept = {operation: "accept", chatRoomInviteId: invitation}
        shared.wrong = as("kit", accept)
        shared.joined = as("jo", accept)
        shared.member = as("jo").out.circles
        shared.other = as("kit").out.circles
        shared.left = as("jo", {operation: "leave", chatRoomId: id})
        shared.after = as("jo").out.circles
        shared.replay = as("jo", accept)
    },
    then() {
        !!shared.id
        !!shared.invitation
        shared.owner.length == 1
        shared.owner[0].chatRoomId == shared.id
        shared.outsider.refused == true
        shared.pending.circles.length == 0
        shared.pending.invitations[0].chatRoomInviteId == shared.invitation
        shared.wrong.refused == true
        shared.joined.refused == false
        shared.member[0].chatRoomId == shared.id
        shared.other.length == 0
        shared.left.refused == false
        shared.after.length == 0
        shared.replay.refused == true
    }
})
