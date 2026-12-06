"""Record Simple Mode's spoken lines into one downloadable voice pack per language.

    pip install edge-tts miniaudio lameenc
    python tools/make_voice_packs.py frontend            # all five languages
    python tools/make_voice_packs.py frontend kn te      # only these

Phones without a Kannada or Telugu voice (and many PCs) say nothing; the pack gives them sound. Each line of
src/features/simple/voice/phrases.ts is spoken by a Microsoft neural voice (edge-tts), trimmed of its silence and saved
small (32 kbps mono). Lines with a {count} or {amount} are cut at the gap and the number is said from number clips:
0-99, each hundred, each thousand up to 99,000, and the words lakh, crore and rupees.

A pack is one file, public/voice/<lang>-<hash>.pack: a 4-byte little-endian header length, a JSON header
{"v": 1, "lang", "clips": {id: [offset, length]}} and the MP3 clips one after another. The app learns the current file
names from src/features/simple/voice/packs.generated.ts, which this script writes.

Raw recordings are kept in tools/.voice-cache, so a second run only asks for lines that changed.
"""

import asyncio
import hashlib
import json
import re
import struct
import subprocess
import sys
from pathlib import Path

import edge_tts
import lameenc
import miniaudio

VOICES = {
    "kn": "kn-IN-SapnaNeural",
    "hi": "hi-IN-SwaraNeural",
    "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-ShrutiNeural",
    "en": "en-IN-NeerjaNeural",
}
# The phone voice speaks at 0.92; keep the recordings at the same pace.
RATE = "-8%"
WORDS = {
    "kn": {"lakh": "ಲಕ್ಷ", "crore": "ಕೋಟಿ", "rupees": "ರೂಪಾಯಿ", "rupee": "ರೂಪಾಯಿ"},
    "hi": {"lakh": "लाख", "crore": "करोड़", "rupees": "रुपये", "rupee": "रुपया"},
    "ta": {"lakh": "லட்சம்", "crore": "கோடி", "rupees": "ரூபாய்", "rupee": "ரூபாய்"},
    "te": {"lakh": "లక్ష", "crore": "కోటి", "rupees": "రూపాయలు", "rupee": "రూపాయి"},
    "en": {"lakh": "lakh", "crore": "crore", "rupees": "rupees", "rupee": "rupee"},
}
SAMPLE_RATE = 24000
BITRATE = 32
CONCURRENCY = 6
VAR = re.compile(r"\{(\w+)\}")

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".voice-cache"


def load_phrases(frontend: Path) -> dict:
    """PHRASES from phrases.ts, read by Node (which strips the TypeScript types)."""
    script = (
        "const m = await import('./src/features/simple/voice/phrases.ts');"
        "process.stdout.write(JSON.stringify(m.PHRASES))"
    )
    out = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=frontend,
        check=True,
        capture_output=True,
    )
    return json.loads(out.stdout.decode("utf-8"))


def clip_texts(phrases: dict, lang: str) -> dict[str, str]:
    """Every clip of one language's pack: its id and the text the voice reads."""
    clips: dict[str, str] = {}
    for key, entry in phrases.items():
        text = (entry.get(lang) or "").strip()
        if not text:
            continue  # the app says the English line with the phone voice
        if not VAR.search(text):
            clips[key] = text
            continue
        # "{amount} ಬಂತು" -> the number clips, then "ಬಂತು" as clip "paid-amount#1".
        for i, part in enumerate(VAR.split(text)[::2]):
            part = part.strip(" ,.")
            if part:
                clips[f"{key}#{i}"] = part
    # Numbers as numerals: the voice says them the way the language does (Telugu 1000 is "వెయ్యి", not "ఒకటి వేలు").
    for n in range(100):
        clips[f"n{n}"] = str(n)
    for n in range(100, 1000, 100):
        clips[f"n{n}"] = str(n)
    for n in range(1000, 100_000, 1000):
        clips[f"t{n}"] = str(n)
    for word, text in WORDS[lang].items():
        clips[f"w-{word}"] = text
    return clips


async def record(voice: str, text: str, sem: asyncio.Semaphore) -> bytes:
    name = hashlib.sha1(f"{voice}|{RATE}|{text}".encode()).hexdigest()
    path = CACHE / voice / f"{name}.mp3"
    if path.exists():
        return path.read_bytes()
    async with sem:
        for attempt in range(4):
            try:
                audio = b""
                async for chunk in edge_tts.Communicate(text, voice, rate=RATE).stream():
                    if chunk["type"] == "audio":
                        audio += chunk["data"]
                if not audio:
                    raise RuntimeError("no audio")
                break
            except Exception as err:  # noqa: BLE001 - the free service drops a request now and then
                if attempt == 3:
                    raise RuntimeError(f"{voice}: could not record {text!r}: {err}") from err
                await asyncio.sleep(1 + attempt * 2)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(audio)
    return audio


def shrink(raw: bytes) -> bytes:
    """Cut the silence before and after the words and save the clip at 32 kbps mono."""
    decoded = miniaudio.decode(
        raw,
        output_format=miniaudio.SampleFormat.SIGNED16,
        nchannels=1,
        sample_rate=SAMPLE_RATE,
    )
    samples = decoded.samples
    peak = max((abs(v) for v in samples), default=0)
    threshold = max(200, peak * 0.02)
    loud = [i for i, v in enumerate(samples) if abs(v) > threshold]
    if loud:
        start = max(0, loud[0] - int(0.04 * SAMPLE_RATE))
        end = min(len(samples), loud[-1] + int(0.08 * SAMPLE_RATE))
        samples = samples[start:end]
    enc = lameenc.Encoder()
    enc.set_bit_rate(BITRATE)
    enc.set_in_sample_rate(SAMPLE_RATE)
    enc.set_channels(1)
    enc.set_quality(2)
    return bytes(enc.encode(samples.tobytes()) + enc.flush())


async def make_pack(phrases: dict, lang: str, out_dir: Path) -> dict:
    voice = VOICES[lang]
    texts = clip_texts(phrases, lang)
    sem = asyncio.Semaphore(CONCURRENCY)
    ids = list(texts)
    raws = await asyncio.gather(*(record(voice, texts[i], sem) for i in ids))

    index: dict[str, list[int]] = {}
    body = bytearray()
    for clip_id, raw in zip(ids, raws, strict=True):
        mp3 = shrink(raw)
        index[clip_id] = [len(body), len(mp3)]
        body += mp3
    header = json.dumps({"v": 1, "lang": lang, "clips": index}, separators=(",", ":")).encode("utf-8")
    data = struct.pack("<I", len(header)) + header + bytes(body)

    digest = hashlib.sha1(data).hexdigest()[:10]
    for old in out_dir.glob(f"{lang}-*.pack"):
        old.unlink()
    name = f"{lang}-{digest}.pack"
    (out_dir / name).write_bytes(data)
    print(f"{lang}: {len(ids)} clips, {len(data) / 1024:.0f} KB -> public/voice/{name}")
    return {"url": f"/voice/{name}", "bytes": len(data)}


def write_manifest(frontend: Path, packs: dict) -> None:
    path = frontend / "src/features/simple/voice/packs.generated.ts"
    lines = [
        "// Written by tools/make_voice_packs.py: do not edit. Run it again after changing phrases.ts.",
        "import type { Lang } from './phrases'",
        "",
        "export const VOICE_PACKS: Record<Lang, { url: string; bytes: number }> = {",
    ]
    for lang in VOICES:
        p = packs[lang]
        lines.append(f"  {lang}: {{ url: '{p['url']}', bytes: {p['bytes']} }},")
    lines += ["}", ""]
    path.write_text("\n".join(lines), encoding="utf-8")


async def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    frontend = Path(sys.argv[1]).resolve()
    langs = sys.argv[2:] or list(VOICES)
    out_dir = frontend / "public/voice"
    out_dir.mkdir(parents=True, exist_ok=True)

    phrases = load_phrases(frontend)
    # Keep the packs not rebuilt this time.
    packs = {}
    for lang in VOICES:
        existing = sorted(out_dir.glob(f"{lang}-*.pack"))
        if existing:
            packs[lang] = {"url": f"/voice/{existing[-1].name}", "bytes": existing[-1].stat().st_size}
    for lang in langs:
        packs[lang] = await make_pack(phrases, lang, out_dir)
    missing = [lang for lang in VOICES if lang not in packs]
    if missing:
        sys.exit(f"No pack yet for {missing}: run without a language list first.")
    write_manifest(frontend, packs)


if __name__ == "__main__":
    asyncio.run(main())
