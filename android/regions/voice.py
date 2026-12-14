"""Compile an offline cue bank from a locally installed English Piper model."""
import base64
import io
import json
import sys
import wave
from pathlib import Path
from piper import PiperVoice

phrases = {
    'start':'Walking guidance started. Follow the highlighted route.',
    'left':'Turn left.', 'right':'Turn right.', 'straight':'Continue straight.',
    'back':'Make a U turn.', 'slightLeft':'Bear left.', 'slightRight':'Bear right.',
    'ahead':'In fifty meters,', 'end':'End of the mapped route. Check the destination pin.',
    'lost':'Off route. Check your position.', 'reroute':'Route updated.',
    'pause':'Guidance paused. Waiting for a more accurate position.'
}
voice = PiperVoice.load(sys.argv[1])
bank = {}
for key, phrase in phrases.items():
    data = io.BytesIO()
    with wave.open(data, "wb") as wav:
        voice.synthesize_wav(phrase, wav)
    bank[key] = base64.b64encode(data.getvalue()).decode()
Path(sys.argv[2]).write_text(json.dumps(bank))
