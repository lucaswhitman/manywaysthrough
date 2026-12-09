"""Generate narration clips for the guided player with ElevenLabs.

Usage: ELEVENLABS_API_KEY=... python3 pipeline/make_audio.py [practice-id ...]
Writes audio/<practice-id>/<step>.mp3 and audio/cues/<cue>.mp3. A clip is regenerated only when
its text or the voice settings change (tracked in audio/manifest.json), so re-runs are cheap.
"""
import hashlib, json, os, subprocess, sys

VOICE = "rAsfH6d68tmh0XRGXp4D"
MODEL = "eleven_multilingual_v2"
SETTINGS = {"stability": 0.45, "similarity_boost": 0.8, "style": 0.3, "speed": 0.8, "use_speaker_boost": True}
# Spoken by the player outside any one practice. Cue names match the phases in path.html (breathing()).
CUES = {
    "in": "Breathe in.", "more": "And a little more.", "hold": "Hold.", "out": "Breathe out.", "sigh": "Long sigh out.",
    "return": "Gently come back. When you are ready, notice how strong the feeling is now.",
}

KEY = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("set ELEVENLABS_API_KEY")
data = json.load(open("data/map.json"))
manifest_path = "audio/manifest.json"
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}


def clip(path, text, prev="", nxt=""):
    sig = hashlib.sha1(json.dumps([VOICE, MODEL, SETTINGS, text]).encode()).hexdigest()[:12]
    if manifest.get(path) == sig and os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    body = json.dumps({"text": text, "model_id": MODEL, "voice_settings": SETTINGS, "previous_text": prev, "next_text": nxt})
    # curl, not urllib: this machine's Python can't verify TLS through the local proxy.
    r = subprocess.run(["curl", "-sf", "-X", "POST", f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128",
                        "-H", f"xi-api-key: {KEY}", "-H", "Content-Type: application/json", "--data-binary", "@-", "-o", path],
                       input=body.encode())
    if r.returncode:
        sys.exit(f"failed on {path}")
    manifest[path] = sig
    json.dump(manifest, open(manifest_path, "w"), indent=1, sort_keys=True)
    print("made", path)


only = set(sys.argv[1:])
for name, text in CUES.items():
    clip(f"audio/cues/{name}.mp3", text)
for p in data["practices"]:
    if only and p["id"] not in only:
        continue
    steps = p["steps"]
    for i, text in enumerate(steps):
        clip(f"audio/{p['id']}/{i}.mp3", text, steps[i - 1] if i else "", steps[i + 1] if i + 1 < len(steps) else "")
