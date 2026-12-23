#!/usr/bin/env python3
"""Test GPS on the Android emulator for the journey check: a test provider that stays up, and fixes that are checked.

    gps.py hold LAT,LON [--seconds 30] [--serial emulator-5554]    one fix a second at a point (a phone that waits)
    gps.py check [--serial emulator-5554]                          set up the provider and say what is wrong

Why: `cmd location providers set-test-provider-location` gives one fix when it is called, and none after. A page or a
service that asks for a fresh fix after that gets nothing, and the call fails with no sign when the test provider is
gone (a reboot or another tool removed it). So the replay sends a fix every second, also while it waits for a tap,
reads the answer of every call, adds the provider again when it is gone and starts the shell again when adb drops it.
Synthetic positions only.
"""
import argparse, os, queue, subprocess, sys, threading, time

ADB = os.path.expanduser("~/Android/Sdk/platform-tools/adb")


class Gps:
    """One adb shell that sends fixes; each call is checked by a marker line after it."""

    def __init__(self, serial, log=print):
        self.adb, self.log, self.shell, self.lines, self.count = [ADB, "-s", serial], log, None, None, 0
        self.problems = []  # (time, what) for the transcript
        self.setup()

    def run(self, *args, timeout=20):
        return subprocess.run(self.adb + list(args), capture_output=True, text=True, timeout=timeout)

    def setup(self):
        """The test provider, enabled, with the shell allowed to mock; the phone kept from idle throttling."""
        self.run("wait-for-device", timeout=120)
        self.run("shell", "appops", "set", "com.android.shell", "android:mock_location", "allow")
        self.run("shell", "cmd", "location", "providers", "add-test-provider", "gps")
        self.run("shell", "cmd", "location", "providers", "set-test-provider-enabled", "gps", "true")
        # An unplugged emulator with the screen off goes idle and still (its motion sensor never moves): Android then
        # throttles location. A real phone in a moving car is not still, so the replay keeps the emulator out of idle.
        self.run("shell", "dumpsys", "deviceidle", "disable")
        self.start_shell()

    def start_shell(self):
        if self.shell:
            try: self.shell.kill()
            except Exception: pass
            # The old pipe is broken when adbd restarted (adb root): drop it with no error at exit.
            try: self.shell.stdin.close()
            except Exception: pass
        self.shell = subprocess.Popen(self.adb + ["shell"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        self.lines = queue.Queue()
        out, lines = self.shell.stdout, self.lines
        threading.Thread(target=lambda: [lines.put(l) for l in out], daemon=True).start()

    def problem(self, what):
        self.problems.append((int(time.time() * 1000), what))
        self.log("gps: " + what)

    def fix(self, lat, lon, accuracy=5.0):
        """Send one fix; True when Android took it. On a gone provider or a dead shell: set up again and send again."""
        for attempt in range(3):
            self.count += 1
            mark = "@fix%d" % self.count
            try:
                self.shell.stdin.write("cmd location providers set-test-provider-location gps --location %.7f,%.7f --accuracy %.1f 2>&1; echo %s $?\n" % (lat, lon, accuracy, mark))
                self.shell.stdin.flush()
            except (BrokenPipeError, OSError):
                self.problem("the adb shell ended; starting it again"); self.setup(); continue
            said, deadline = [], time.time() + 5
            while time.time() < deadline:
                try: line = self.lines.get(timeout=max(0.01, deadline - time.time())).strip()
                except queue.Empty: break
                if line.startswith(mark):
                    if line.endswith(" 0") and not any("Exception" in s for s in said): return True
                    break
                said.append(line)
            text = " ".join(said)[:200]
            if not said and time.time() >= deadline: self.problem("no answer from adb in 5 s; starting the shell again"); self.setup(); continue
            self.problem("fix refused (%s); adding the test provider again" % (text or "no reason"))
            self.setup()
        return False

    def close(self):
        try: self.shell.stdin.close(); self.shell.wait(timeout=5)
        except Exception: self.shell.kill()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("what", choices=["hold", "check"]); p.add_argument("point", nargs="?")
    p.add_argument("--seconds", type=float, default=30); p.add_argument("--serial", default="emulator-5554")
    a = p.parse_args()
    g = Gps(a.serial)
    if a.what == "check":
        state = g.run("shell", "dumpsys", "location").stdout
        print("ok: the gps test provider is set" if "gps provider [mock]" in state else "no gps test provider"); g.close(); return
    lat, lon = (float(v) for v in a.point.split(","))
    start, sent, tick = time.time(), 0, 0
    while time.time() - start < a.seconds:
        # A still phone: under a metre of jitter, so every fix is new to Android.
        j = ((tick % 7) - 3) * 2e-6
        sent += g.fix(lat + j, lon - j)
        tick += 1
        time.sleep(max(0, start + tick - time.time()))
    g.close()
    print("held %d fixes, %d problems" % (sent, len(g.problems)))


if __name__ == "__main__":
    main()
