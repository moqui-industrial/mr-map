// Driving guidance: when to speak each turn, what to say, where the car is between GPS fixes, the speed limit, the
// side of the destination and the reports ahead. Cue timing follows Organic Maps (libs/routing/
// turns_notification_manager.cpp): a first cue about 24 s before the turn (at least 60 m, at most 2 km), said with
// the distance rounded down to a spoken step; a second cue about 7 s before it (6 s plus the lead, 30 to 150 m); a turn that follows
// within 400 m is said with the first ("Turn left, then turn right"). On a highway an exit also gets an early cue
// about 2 km before it. The car's position between fixes is the expected one from its speed, so a late fix never
// makes a cue late. The Android service (android/voice/MapGuide.kt, DriveCues) uses the same numbers and texts.
window.driveGuide = (() => {
    const FIRST = 24, FIRST_MIN = 60, FIRST_MAX = 2000, NOW = 6, NOW_MIN = 30, NOW_MAX = 150, THEN = 400, EARLY = 2000;
    // A road held this far after a turn gets "Continue on I-15 North for 30 kilometers" after the turn, as in Google Maps.
    const CONTINUE = 5000;
    // The time between the decision and the first sound: the GPS delay and the start of speech.
    const LEAD = 1.2;
    const metric = [50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 2500, 3000];
    let spoken = metric;
    const generic = /^(footway|path|pedestrian|residential|unclassified|tertiary|secondary|primary|trunk|motorway|cycleway|track|bridleway|service|living_street|unknown)$/i;
    const actions = {left: "turn left", right: "turn right", straight: "continue straight", slightLeft: "keep left", slightRight: "keep right",
        back: "make a U-turn", start: "head out", end: "arrive"};
    // Miles where the road signs use them (main.js sets it): the steps a driver knows, by their distance in metres.
    const imperial = [[46, "150 feet"], [61, "200 feet"], [91, "300 feet"], [122, "400 feet"], [152, "500 feet"], [244, "800 feet"], [305, "1000 feet"], [402, "a quarter mile"],
        [805, "half a mile"], [1207, "three quarters of a mile"], [1609, "1 mile"], [2414, "1.5 miles"], [3219, "2 miles"]];
    let miles = false;
    function words(m) {
        if (miles) {
            if (m > 2800) { const n = Math.round(m / 1609.344); return n + " miles"; }
            return imperial.reduce((best, x) => Math.abs(x[0] - m) < Math.abs(best[0] - m) ? x : best)[1];
        }
        if (m >= 1000) { const km = m / 1000; return (Number.isInteger(km) ? km : km.toFixed(1)) + (km === 1 ? " kilometer" : " kilometers"); }
        return m + " meters";
    }
    // The bundled clips say meters only: in miles, a cue with no system voice is the turn alone.
    const cueKeys = (distance, step) => miles ? [turnClip(step)] : [distanceClip(distance), turnClip(step)];
    const floorSpoken = m => [...spoken].reverse().find(d => d <= m) || 0;
    // A turn's distance, said as the nearest spoken step: "In 100 meters" at 96 m, not "In 50 meters" (journey review,
    // 0.1.49). Reports ahead still round down.
    const nearSpoken = m => m < spoken[0] / 2 ? 0 : spoken.reduce((best, d) => Math.abs(d - m) < Math.abs(best - m) ? d : best, spoken[0]);
    const clean = name => { const n = String(name || "").replace(/[<>\x00-\x1F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100); return generic.test(n) ? "" : n; };
    // The action of a step, lower case: "turn right onto Main Street", "take the exit", "keep left".
    function action(step) {
        if (isStop(step)) return "your stop" + (step.name ? ", " + String(step.name).slice(0, 80) + "," : "") + " is ahead";
        // A highway: its number ("I-15 North") before its name; another road: its name, else its number.
        const ref = clean(step.ref), name = (step.merge || step.highway) && ref ? ref : clean(step.name) || ref;
        if (step.exit) {
            // "Take exit 341 toward Ogden"; with no exit number, "Take the exit toward US-89 North, South Ogden".
            let text = step.exitNo ? "take exit " + clean(step.exitNo) : (step.label && !/^Take exit /.test(step.label) ? step.label : "Take the exit").toLowerCase();
            const toward = clean(step.toward);
            if (toward) text += " toward " + toward;
            else if (name) text += " onto " + name;
            return text;
        }
        let text = step.merge ? "merge" : actions[step.cue] || "continue";
        if (name) text += (step.cue === "straight" && !step.merge ? " on " : " onto ") + name;
        return text;
    }
    // The banner's line under the distance: "Exit 341 · Toward Ogden", "I-15 North", or the street.
    function signText(step) {
        if (step.exit) return [step.exitNo ? "Exit " + clean(step.exitNo) : "Exit", step.toward ? "Toward " + clean(step.toward) : clean(step.ref)].filter(Boolean).join(" · ");
        if (step.merge) return clean(step.ref) || clean(step.name);
        return clean(step.name) || clean(step.ref);
    }
    const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
    const isStop = step => /^Stop\b/.test(step.label || "");
    const stopName = step => step.name ? ", " + String(step.name).slice(0, 80) : "";
    // The road a step goes onto, for "Continue on ...": a highway by its number, another road by its name.
    const roadOf = step => { const ref = clean(step.ref); return (step.merge || step.highway) && ref ? ref : clean(step.name) || ref; };
    // "Continue on I-15 North for 30 kilometers.": whole kilometers, rounded.
    const continueText = (road, metres) => "Continue on " + road + " for " + (miles ? Math.max(1, Math.round(metres / 1609.344)) + (metres < 2414 ? " mile" : " miles") : words(Math.max(1, Math.round(metres / 1000)) * 1000)) + ".";
    // The bundled clips that say a cue with no system voice (android/regions/voice.py): a distance clip ("In five
    // hundred meters,") is always followed by the turn clip ("Turn left."), so no cue ends at a comma.
    const clipDistances = [50, 100, 200, 300, 500, 1000];
    const distanceClip = m => { const d = [...clipDistances].reverse().find(x => x <= m) || 50; return d === 50 ? "ahead" : "ahead" + d; };
    function turnClip(step) {
        if (step.cue === "end") return "end";
        if (step.exit) return step.cue === "left" || step.cue === "slightLeft" ? "slightLeft" : "slightRight";
        if (step.merge) return "straight";
        return ["left", "right", "straight", "slightLeft", "slightRight", "back"].includes(step.cue) ? step.cue : "straight";
    }
    // The lanes to use for a turn, as Organic Maps chooses them (libs/routing/lanes/lanes_recommendation.cpp): the
    // lanes with the turn's own arrow; else an arrow close to it (a slight right for a right turn); else the first
    // lane with no arrows on the side of the turn. With none of these, no lanes show.
    const exactWay = {straight: ["through"], left: ["left"], right: ["right"], slightLeft: ["slight_left"], slightRight: ["slight_right"],
        sharpLeft: ["sharp_left"], sharpRight: ["sharp_right"], back: ["reverse"]};
    const nearWay = {straight: ["slight_right", "slight_left"], left: ["slight_left", "sharp_left"], right: ["slight_right", "sharp_right"],
        slightLeft: ["left"], slightRight: ["right"], sharpLeft: ["left"], sharpRight: ["right"], back: ["sharp_left"]};
    function recommend(lanes, step) {
        if (!Array.isArray(lanes) || !lanes.length) return null;
        const list = lanes.map(l => ({turns: (Array.isArray(l?.turns) ? l.turns : []).map(String)}));
        const way = step.exit ? (step.cue === "left" || step.cue === "slightLeft" ? "slightLeft" : "slightRight") : step.cue;
        if (!exactWay[way]) return null;
        let use = list.map(l => l.turns.some(t => exactWay[way].includes(t)));
        if (!use.some(Boolean)) use = list.map(l => l.turns.some(t => nearWay[way].includes(t)));
        if (!use.some(Boolean)) {
            const leftSide = /left/i.test(way), rightSide = /right/i.test(way);
            const order = leftSide ? list.map((_, i) => i) : rightSide ? list.map((_, i) => list.length - 1 - i) : [];
            const free = order.find(i => !list[i].turns.length);
            if (free !== undefined) use[free] = true;
        }
        if (!use.some(Boolean)) return null;
        return list.map((l, i) => ({turns: l.turns, use: !!use[i]}));
    }
    const lanesText = step => {
        const lanes = step.lanes;
        if (!Array.isArray(lanes) || !lanes.length) return "";
        const use = lanes.map((l, i) => l.use ? i : -1).filter(i => i >= 0);
        if (!use.length || use.length === lanes.length) return "";
        const side = use.every(i => i >= lanes.length / 2) ? "right" : use.every(i => i < lanes.length / 2) ? "left" : "";
        return side ? " Use the " + side + (use.length > 1 ? " " + use.length + " lanes" : " lane") + "." : "";
    };
    // The side of the destination from the last stretch of the route. The local grid has x east and y south.
    function side(line, pin) {
        if (!pin || line.length < 2) return "ahead";
        let i = line.length - 2;
        // The heading of the last 25 m: a last bend of a few metres (into a parking lot) is not where the driver looks.
        while (i > 0 && Math.hypot(line.at(-1)[0] - line[i][0], line.at(-1)[1] - line[i][1]) < 25) i--;
        const a = line[i], b = line.at(-1), dx = b[0] - a[0], dy = b[1] - a[1], px = pin[0] - b[0], py = pin[1] - b[1];
        if (Math.hypot(px, py) < 4) return "ahead";
        // A pin almost straight on (within 35° of the last stretch) is "ahead": a side said there is a guess that is
        // wrong half the time (journey review, 0.1.49: a pin 5 m past the end of the road was said "on the left").
        const cross = dx * py - dy * px, dot = dx * px + dy * py;
        if (Math.abs(Math.atan2(cross, dot)) < 35 * Math.PI / 180) return "ahead";
        return cross > 0 ? "right" : "left";
    }
    // The texts for a step: the first cue at `distance`, the early exit cue and the second cue (with the next turn
    // when it comes within 400 m).
    function texts(step, next, distance) {
        const act = action(step), lanes = lanesText(step);
        const arrive = step.cue === "end";
        const destOf = s => "your destination is " + (s.side === "left" || s.side === "right" ? "on the " + s.side : "ahead");
        const dest = destOf(step);
        const first = arrive ? "In " + words(distance) + ", " + dest + "." : "In " + words(distance) + ", " + act + "." + lanes;
        let now = arrive ? cap(dest) + "." : cap(act) + ".";
        if (!arrive && next && next.offset - step.offset < THEN) now = cap(act) + ", then " + (next.cue === "end" ? destOf(next) : action(next)) + ".";
        // A stop is said when the car reaches it: "You reached your stop, Chevron.", with the next turn when it is close.
        if (isStop(step)) now = "You reached your stop" + stopName(step) + "." + (next && next.offset - step.offset < THEN ?
            " Then " + (next.cue === "end" ? destOf(next) : action(next)) + "." : "");
        const early = step.exit ? "In " + words(EARLY) + ", " + act + "." + lanes : "";
        return {first, now, early};
    }
    // The steps to speak: the route's turns after the start, then the arrival with its side.
    function plan(route, pin) {
        // A street that only changes its name ("continue straight") is not said, as in Organic Maps; a stop is.
        const steps = route.steps.slice(1).filter(s => s.offset > 0 && (s.cue !== "straight" || s.exit || s.merge || /^Stop\b/.test(s.label || "")))
            .map(s => ({...s}));
        for (const s of steps) {
            const part = route.parts?.find(p => s.offset - 1 >= p.offset && s.offset - 1 < p.offset + p.length);
            const lanes = recommend(part?.lanes, s);
            if (lanes) s.lanes = lanes;
        }
        steps.push({cue: "end", label: "Arrive", name: "", offset: route.metres, side: side(route.line, pin)});
        // A long stretch on one road after a turn: "Continue on ..." once the turn is passed. Not after an exit (the
        // ramp) or a stop.
        steps.forEach((s, i) => {
            const road = roadOf(s), next = steps[i + 1];
            // A stop in a tight series of turns must not hold up the departure instructions.
            if (isStop(s) && next && next.offset - s.offset < 120 && !isStop(next) && next.cue !== "end") {
                s.depart = "After your stop, " + action(next) + ".";
                s.departClip = turnClip(next);
            }
            // After an exit: the road on its sign ("Toward US-89 North, South Ogden": US-89 North), when the sign names one.
            const signRoad = s.exit ? (clean(s.toward).split(",")[0].trim().match(/^(?:[A-Z]{1,3}[- ]?\d+[A-Z]?(?: (?:North|South|East|West))?)$/) || [])[0] : null;
            const onto = s.exit ? signRoad : road;
            if (next && onto && !isStop(s) && s.cue !== "end" && next.offset - s.offset >= CONTINUE) s.cont = onto;
        });
        return steps;
    }
    // The speed limit and the road at a distance along the route.
    function partAt(route, along) {
        return route.parts?.find(p => along >= p.offset && along < p.offset + p.length) || route.parts?.at(-1) || null;
    }
    // A planner for one route. `update(along, speed, at)` takes the distance along the route at time `at` (ms) and the
    // speed in m/s, and answers the cues due now. `predict(now)` is the expected distance along the route at `now`.
    function planner(route, pin, {log = () => {}} = {}) {
        const steps = plan(route, pin);
        const said = steps.map(() => ({first: false, now: false, early: false, cont: false, distance: 0}));
        let cursor = 0, last = null, pendingStop = null;
        function update(along, speed, at = Date.now()) {
            last = {along, speed: Math.max(0, speed || 0), at};
            return due(along + Math.max(3, last.speed) * LEAD, Math.max(3, last.speed), at);
        }
        function predict(now = Date.now()) {
            if (!last) return 0;
            return last.along + last.speed * Math.min(3, Math.max(0, (now - last.at) / 1000));
        }
        // Between fixes: the cues due at the expected position.
        function tick(now = Date.now()) {
            if (!last || !last.speed) return [];
            return due(predict(now) + last.speed * LEAD, last.speed, now);
        }
        function due(ahead, v, at) {
            const out = [];
            if (pendingStop && ahead - v * LEAD >= pendingStop.offset) {
                out.push({kind:"stop", step:pendingStop, text:"You reached your stop" + stopName(pendingStop) + ".", keys:[]});
                pendingStop = null;
            }
            while (steps[cursor] && steps[cursor].offset < ahead - v * LEAD - 20) {
                log({type: "passed", step: cursor, at, offset: steps[cursor].offset});
                cursor++;
            }
            if (!steps[cursor]) return out;
            const firstAt = Math.max(FIRST_MIN, Math.min(FIRST_MAX, v * FIRST)), nowAt = Math.max(NOW_MIN, Math.min(NOW_MAX, v * NOW));
            // "Continue on I-15 North for 30 kilometers": about 3 s after the turn onto a long road, when no other cue
            // comes in the next kilometer.
            const passed = steps[cursor - 1], left = steps[cursor].offset - ahead;
            if (passed?.cont && !said[cursor - 1].cont && ahead - v * LEAD - passed.offset >= Math.max(20, v * 3)) {
                said[cursor - 1].cont = true;
                if (left - Math.max(firstAt, steps[cursor].exit ? EARLY : 0) > 1000)
                    out.push({kind: "continue", step: passed, text: continueText(passed.cont, left + v * LEAD), keys: ["straight"], remaining: left});
            }
            // The turn to speak: the next one as soon as this one's second cue is done, so a turn 30 m after the last
            // is not missed while the car is still passing the last. Before the car passes, only its second cue
            // ("Turn right") can come; the first ("In 300 meters, ...") waits, so it is never said before the last turn.
            let i = cursor;
            while (said[i].now && steps[i + 1]) i++;
            const step = steps[i], s = said[i], remaining = step.offset - ahead, next = steps[i + 1];
            const previous = steps[i - 1];
            // An early exit cue, about 2 km before it on a highway.
            const later = i > cursor;
            if (!later && step.exit && !s.early && remaining <= EARLY && remaining > firstAt + 300) {
                s.early = true;
                const distance = nearSpoken(remaining + v * LEAD);
                out.push({kind: "early", step, text: "In " + words(distance) + ", " + action(step) + "." + lanesText(step), keys: cueKeys(distance, step), remaining: step.offset - ahead + v * LEAD, distance});
            }
            // The first cue: a turn that comes right after the last one was said with it.
            // Said with the last turn ("then"): only when that turn's own cue was spoken, never along a chain of
            // turns that were not.
            const combined = previous && said[i - 1].spoken && step.offset - previous.offset < THEN;
            if (!later && !s.first && !s.now && !combined && remaining <= firstAt && remaining > nowAt + v * 4) {
                const distance = nearSpoken(remaining + v * LEAD);
                s.first = true;
                if (distance >= 50) out.push({kind: "first", step, text: texts(step, next, distance).first, keys: cueKeys(distance, step), remaining: step.offset - ahead + v * LEAD, distance});
            }
            // A turn within 120 m of the last one, said with it ("then"), is not said again: its own cue could come
            // only after the first turn, too late (journey replay; Organic Maps uses 50 m, kDistanceNotifyThresholdM).
            if (!s.now && combined && previous && step.offset - previous.offset < 120 && step.cue !== "end" && !isStop(step)) s.now = true;
            // A stop: said as the car reaches it.
            if (!s.now && step.depart && remaining <= nowAt && remaining > 0) {
                s.now = true; s.spoken = true; pendingStop = step;
                out.push({kind:"now", step, text:step.depart, keys:[step.departClip], remaining:remaining + v * LEAD});
            } else if (!s.now && isStop(step) && remaining <= 0 && remaining > -40) {
                s.now = true; s.spoken = true;
                out.push({kind: "now", step, text: texts(step, next, 0).now, keys: ["straight"], remaining: step.offset - ahead + v * LEAD});
            } else if (!s.now && !isStop(step) && remaining <= nowAt && remaining > -10) {
                s.now = true; s.spoken = true;
                out.push({kind: "now", step, text: texts(step, next, 0).now, keys: [turnClip(step)], remaining: step.offset - ahead + v * LEAD});
            }
            return out;
        }
        return {steps, update, tick, predict, get cursor() { return cursor; }, get step() { return steps[cursor]; }, get next() { return steps[cursor + 1]; }};
    }
    // Reports along the route: each once, about 1 km ahead (30 s at speed), with its distance rounded down.
    function reportCues(route, reports, project) {
        const said = new Set();
        const names = {police: "Police reported ahead", crash: "Crash ahead", hazard: "Hazard ahead", closure: "Road closed ahead", camera: "Speed camera ahead"};
        return (along, speed) => {
            const v = Math.max(3, speed || 0), out = [];
            for (const r of reports()) {
                if (said.has(r.id) || !Number.isFinite(r.along)) continue;
                const remaining = r.along - along, at = Math.max(400, Math.min(2000, v * 45));
                if (remaining < 0 || remaining > at) continue;
                said.add(r.id);
                const d = floorSpoken(remaining);
                out.push({kind: "report", report: r, text: (names[r.type] || "Report ahead") + (d >= 100 ? ", " + words(d) + "." : ".")});
            }
            return out;
        };
    }
    // The cue list for the Android service: each spoken step's offset, its words and the lock-screen title.
    function cueList(route, pin) {
        const steps = plan(route, pin);
        return steps.map((s, i) => {
            const t = texts(s, steps[i + 1], 0), end = s.cue === "end";
            const act = end ? "your destination is " + (s.side === "ahead" ? "ahead" : "on the " + s.side) : action(s);
            return {offset: Math.round(s.offset * 10) / 10, act, lanes: lanesText(s), now: t.now, early: t.early, title: cap(act), clip: turnClip(s),
                ...(isStop(s) ? {stop: true} : {}), ...(s.depart ? {depart:s.depart, departClip:s.departClip, reached:"You reached your stop" + stopName(s) + "."} : {}), ...(s.cont ? {cont: s.cont} : {})};
        });
    }
    // true: say and round the distances in feet and miles.
    function units(on) { miles = !!on; spoken = miles ? [61, 91, 122, 152, 244, 305, 402, 805, 1207, 1609, 2414, 3219] : metric; }
    return {units, words, planner, plan, texts, recommend, action, signText, side, partAt, words, floorSpoken, nearSpoken, reportCues, cueList, distanceClip, turnClip, FIRST, NOW, THEN, EARLY, LEAD};
})();
