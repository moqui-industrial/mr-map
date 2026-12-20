// Run against the compiled Android DriveCues class. Synthetic distances only.
import java.util.List;
import org.json.JSONObject;
import org.moqui.mobile.DriveCues;

class StopReplay {
    static JSONObject cue(int offset, String action, String now) {
        return new JSONObject().put("offset", offset).put("act", action).put("now", now);
    }

    public static void main(String[] args) {
        var plan = new DriveCues(List.of(
            cue(970, "turn right", "Turn right, then your stop, Market, is ahead."),
            cue(1000, "your stop is ahead", "You reached your stop, Market. Then turn left.")
                .put("stop", true).put("depart", "After your stop, turn left.")
                .put("departClip", "left").put("reached", "You reached your stop, Market."),
            cue(1011, "turn left", "Turn left, then turn right."),
            cue(1023, "turn right", "Turn right, then turn left onto Lake Road."),
            cue(1041, "turn left", "Turn left onto Lake Road."),
            cue(2000, "your destination is ahead", "Your destination is ahead.")));
        int reached = 0, depart = 0, right = 0;
        // At 9 m/s, one fix per second with guidance ticks in between. Allow queued speech
        // to finish before the next sentence starts. Durations model the recorded stop sequence.
        long audioFree = 0;
        for (int ms = 0; ms < 120000; ms += 250) {
            double along = ms * 0.009;
            var events = ms % 1000 == 0 ? plan.update(along, 9, ms) : plan.tick(ms);
            for (var event : events) {
                String text = event.getText();
                long start = Math.max(ms + 350, audioFree);
                audioFree = start + (text.startsWith("After") ? 2200 : 3200);
                if (text.startsWith("After")) {
                    depart++;
                    if (audioFree * 0.009 >= 1000) throw new AssertionError("Late departure instruction");
                }
                if (text.startsWith("Turn right, then turn left")) {
                    right++;
                    if (audioFree * 0.009 >= 1023) throw new AssertionError("Late second turn");
                }
                if (text.startsWith("You reached")) {
                    reached++;
                    if (along < 1000 || along > 1005) throw new AssertionError("Stop confirmation at " + along);
                }
            }
        }
        if (depart != 1 || right != 1 || reached != 1) throw new AssertionError("Missing or repeated instruction");
        System.out.println("Stop and departure timing passed");
    }
}
