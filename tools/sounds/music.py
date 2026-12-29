"""Composes and renders the music from CC0 orchestra and metal samples. Usage: python3 -I music.py <downloads> <output> [name...]

Everything is in E minor. The night runs in 3/4 with bars of exactly 1.075 s, so that its loops can be laid over each other:
"Carol of the Bells" (Leontovych, 1916) in the strings, the "Dies irae" (13th century) in the brass for a boss.
"""
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
from kit import RNG, SR, bell, db, drive, encode, high, k_weight, low, norm, onset, pitch, read, tame, thump

DOWN, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
WANTED = set(sys.argv[3:])
BAR = 1.075
EIGHTH = BAR / 6
PAD = 0.1
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """"F#3" and "Fs3" are 54."""
    letter, sharp, octave = re.fullmatch(r"([A-G])([#s]?)(-?\d)", name).groups()
    return 12 * (int(octave) + 1) + STEPS[letter] + bool(sharp)


#: How far off each note was, for the report at the end.
OFF = []


# ---- Instruments ----

class Instrument:
    """Samples named after the note an octave below the one they sound, as both libraries do."""

    def __init__(self, pattern, layer="", tuned=True):
        self.takes, self.tuned, self.turn, self.ready = {}, tuned, 0, {}
        for path in sorted(DOWN.glob(pattern)):
            found = re.search(r"_([A-G]s?-?\d)(?=[_.])", path.name)
            if found and re.search(layer, path.name):
                self.takes.setdefault(midi(found.group(1)) + 12, []).append(path)
        assert self.takes, pattern

    @staticmethod
    def off(x, want):
        """How many cents the first five partials lie above the note. Never more than 60, and nothing when they're unclear."""
        hertz, y = 440 * 2 ** ((want - 69) / 12), x[int(0.03 * SR): int(1.2 * SR)].mean(1)
        power = np.abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 19)) ** 2
        cents = np.arange(-60, 61, 2)
        scores = [sum(power[round(k * hertz * 2 ** (c / 1200) * (1 << 19) / SR)] ** 0.5 for k in range(1, 6)) for c in cents]
        best = int(cents[int(np.argmax(scores))])
        OFF.append((want, best))
        return best if abs(best) < 58 else 0

    def note(self, want, seconds=None, attack=0.0, release=0.12):
        """A note in stereo. Without `seconds` it rings as long as it was recorded."""
        want = midi(want) if isinstance(want, str) else want
        near = min(self.takes, key=lambda n: (abs(n - want), n))
        self.turn += 1
        path = self.takes[near][self.turn % len(self.takes[near])]
        key = (path, want)
        if key not in self.ready:
            x = read(path, channels=2)
            x = x[max(0, onset(x, -30) - int(0.004 * SR)):]
            x = pitch(x, 2 ** ((want - near) / 12))
            self.ready[key] = norm(pitch(x, 2 ** (-self.off(x, want) / 1200)) if self.tuned else x)
        x = self.ready[key]
        if seconds is None:
            x = x.copy()
        else:
            x = x[: int((seconds + release) * SR)].copy()
        fade = min(len(x), int(release * SR))
        x[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
        if attack:
            n = min(len(x), int(attack * SR))
            x[:n] *= (np.linspace(0, 1, n) ** 1.3)[:, None]
        return x


def one(name, rate=1.0, length=None):
    x = read(DOWN / name, channels=2)
    x = norm(pitch(x[max(0, onset(x, -30) - 100):], rate))
    if length:
        x = x[: int(length * SR)].copy()
        n = int(length * SR * 0.4)
        x[-n:] *= np.linspace(1, 0, n)[: len(x[-n:]), None] ** 1.5
    return x


V, S = "VSCO-2-CE/", "VCSL/Idiophones_Struck_Idiophones_"
DRUM = "VCSL/Membranophones_Struck_Membranophones_"


class Band:
    """The players, opened when they're first needed."""

    PLAYERS = {
        "cello": (V + "Strings_Cello_Section_spic*", "_v2_"), "bass": (V + "Strings_Solo_Contrabass_Spic*", "_v[13]_"), "viola": (V + "Strings_Viola_Section_spic*", "_v2_"), "violin": (V + "Strings_Violin_Section_Spic*", "_v2_"),
        "cello_trem": (V + "Strings_Cello_Section_trem*", "_v2_"), "cello_soft": (V + "Strings_Cello_Section_trem*", "_v1_"), "viola_trem": (V + "Strings_Viola_Section_trem*", "_v2_"), "violin_trem": (V + "Strings_Violin_Section_Trem*", "_v2"), "violin_soft": (V + "Strings_Violin_Section_Trem*", "_v1"),
        "bass_long": (V + "Strings_Solo_Contrabass_SusNV*", "_v3_"), "bass_soft": (V + "Strings_Solo_Contrabass_SusNV*", "_v1_"), "cello_long": (V + "Strings_Cello_Section_susvib*", "_v3_"),
        "tuba": (V + "Brass_Tuba_sus*", "_v[23]_"), "tuba_short": (V + "Brass_Tuba_stac*", "_v2_"), "bone": (V + "Brass_Tenor_Trombone_sus*", "_v[23]_"), "bone_short": (V + "Brass_Tenor_Trombone_stac*", "_v4_"), "horn": (V + "Brass_F_Horn_sus*", "_v[34]_"),
        "chimes": (S + "Tubular_Bells_1*", "_ff?f?_"), "glock": (S + "Glockenspiel_glock_medium*", ""), "hand": (S + "Hand_Chimes*", ""), "bowed": (S + "Vibraphone_Bowed*", ""), "pedal": ("VCSL/*Pipe_Organ_Loud_Pedal*", "_(C1|Ds1|Fs1|A1)"),
    }

    def __getattr__(self, name):
        if name not in self.PLAYERS:
            raise AttributeError(name)
        pattern, layer = self.PLAYERS[name]
        player = Instrument(pattern, layer)
        setattr(self, name, player)
        return player


band = Band()


# ---- The tape ----

class Tape:
    """A stereo loop. Whatever runs over its end goes on at its beginning, so there's never a seam."""

    def __init__(self, seconds, around=True):
        self.n, self.around = round(seconds * SR), around
        self.dry, self.wet = np.zeros((self.n, 2)), np.zeros((self.n, 2))

    def add(self, x, at, gain=0.0, pan=0.0, space=0.25, loose=0.006):
        if x.ndim == 1:
            x = np.stack([x, x], 1)
        # Bows and lips take a moment to speak: the note starts early, so that it's there on the beat.
        at -= min(0.09, onset(x, -6) / SR)
        x = x * db(gain) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
        i = round((at + RNG.uniform(-loose, loose)) * SR)
        if not self.around:
            i = max(0, i)
            x = x[: max(0, self.n - i)]
        spots = (i + np.arange(len(x))) % self.n
        np.add.at(self.dry, spots, x)
        np.add.at(self.wet, spots, x * space)

    def done(self, hall=2.0):
        """Adds the hall. Folding around the loop keeps its tail in one piece."""
        t = np.arange(int(min(hall * 1.6, 5) * SR)) / SR
        out = self.dry.copy()
        for side in (0, 1):
            tail = RNG.standard_normal(len(t)) * 10 ** (-3 * t / hall) * np.minimum(1, t / 0.03)
            tail = low(high(tail, 160), 3800, 1)
            tail /= np.sqrt((tail ** 2).sum())
            size = self.n if self.around else self.n + len(tail)
            wet = np.fft.irfft(np.fft.rfft(self.wet[:, side], size) * np.fft.rfft(tail, size), size)
            out[:, side] += wet[: self.n]
        return out


def twice(x, work):
    """Runs a filter over a loop as if it had always been running."""
    return work(np.concatenate([x, x]))[len(x):]


def lufs(x):
    y = (k_weight(np.concatenate([x, x])) ** 2).sum(1)[len(x):]
    n = int(0.4 * SR)
    blocks = np.array([y[i: i + n].mean() for i in range(0, len(y) - n, n // 4)])
    loud = -0.691 + 10 * np.log10(blocks + 1e-12)
    gate = -0.691 + 10 * np.log10(blocks[loud > -70].mean()) - 10
    return -0.691 + 10 * np.log10(blocks[loud > gate].mean())


def save(name, x, loud, kbps, loop=True):
    # Wide at the top, one point at the bottom.
    mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    side = twice(side[:, None], lambda y: high(y, 150, 1))[:, 0] * 0.62
    x = np.stack([mid + side, mid - side], 1)
    x = x * db(loud - lufs(x))
    peak = 20 * np.log10(np.abs(x).max())
    x = tame(x, -1.0)
    n = int(PAD * SR)
    if loop:
        x = np.concatenate([x[-n:], x, x[:n]])
    size = encode(x, OUT / f"{name}.mp3", kbps, 32000)
    print(f"{name:10s} {len(x) / SR:6.2f} s {size / 1000:6.1f} kB  {loud:.1f} LUFS  peak before rounding {peak:.1f}", flush=True)
    return size


# ---- The night ----

#: The bass of the 32 bars.
ROOTS = "E1 E1 D2 D2 C2 C2 B1 B1  E1 E1 D2 D2 C2 C2 B1 B1  E1 G1 A1 C2 E1 G1 A1 B1  A1 A1 G1 G1 C2 C2 B1 B1".split()
#: The four notes everybody knows, and what becomes of them on the way back.
BELLS, TURN = ("G", "F#", "G", "E"), ("F#", "E", "F#", "D#")
#: The same a third higher, for a second voice.
ABOVE = {"G": "B", "F#": "A", "E": "G", "D#": "F#"}
WHEN = ((0, 2), (2, 1), (3, 1), (4, 2))


def carol(bar):
    return TURN if bar % 32 in (15, 24 - 1, 31) else BELLS


def motif(tape, player, bar, octave, gain, pan=0.0, space=0.2, above=False):
    for (at, _), letter, loud in zip(WHEN, carol(bar), (0, -4, -2.5, -3)):
        want = midi(f"{ABOVE[letter] if above else letter}{octave}")
        tape.add(player.note(want, 0.32, release=0.2), bar * BAR + at * EIGHTH, gain + loud + RNG.uniform(-1, 1), pan, space)


def saw(note, seconds, cutoff, wobble=0.004):
    """An electric growl: detuned saws through a filter."""
    t = np.arange(int(seconds * SR)) / SR
    hertz = 440 * 2 ** ((midi(note) - 69) / 12)
    sides = [sum(2 * ((hertz * r * t + p) % 1) - 1 for r, p in ((1, k), (1 + wobble, 0.3 + k), (1 - wobble, 0.7 + k))) for k in (0.0, 0.41)]
    x = low(np.stack(sides, 1), cutoff, 3)
    n = int(0.006 * SR)
    x[:n] *= np.linspace(0, 1, n)[:, None]
    x[-n * 6:] *= np.linspace(1, 0, n * 6)[:, None]
    return norm(x)


def night_low():
    tape = Tape(32 * BAR)
    for bar, root in enumerate(ROOTS):
        at = bar * BAR
        motif(tape, band.cello, bar, 3, -6, -0.25)
        motif(tape, band.cello, bar, 2, -9, 0.2)
        for k, loud in enumerate((0, -9, -6, -2, -9, -6)):
            tape.add(band.bass.note(root, 0.2, release=0.15), at + k * EIGHTH, -5 + loud + RNG.uniform(-1, 1), 0.1, 0.12)
            tape.add(saw(root, EIGHTH * 0.85, 240 + 420 * (k in (0, 3))), at + k * EIGHTH, -15 + loud * 0.6, 0, 0.05, 0)
        if bar % 2 == 0:
            tape.add(band.bass_long.note(root, 2 * BAR, 0.05, 0.3), at, -10, 0.15, 0.2)
        if bar % 4 == 0:
            tape.add(band.tuba.note(root if root != "E1" else "E2", 2.2, 0.08, 0.8), at, -13, -0.1, 0.4)
        if bar % 8 >= 4:
            tape.add(band.cello_trem.note(midi(root) + 7 + 12 * (midi(root) < 31), BAR, 0.05, 0.25), at, -17 + bar % 8, -0.3, 0.35)
    x = twice(tape.done(1.6), lambda y: bell(high(drive(y, 1.8), 34), 260, -2, 0.7))
    save("night-low", x, -17, 72)


def night_drums():
    tape = Tape(16 * BAR)
    big = [one(DRUM + f"Bass_Drum_2_bassdrum_hit_{v}.wav", 0.9, 1.4) for v in ("ff", "f")]
    skins = [one(V + f"VSCO_1_Percussion_drums_other_ethnic_giant_{n}.wav", r, 1.0) for n, r in (("mallet_EthnicLargeMallet_hit_ff_1", 1.0), ("sticks_EthnicLargeSticks_hit_fff_1", 0.9), ("sticks_EthnicLargeSticks_hit_f_1", 1.1), ("mallet_EthnicLargeMallet_hit_ff_2", 0.8))]
    anvils = [one(S + f"Anvil_Anvil_Hit{i}_v3_rr1_Mid.wav", r, 0.7) for i, r in ((2, 0.5), (3, 0.62))]
    brake = [one(S + f"Brake_Drum_BrakeDrum{i}_wav.wav".replace("_wav", ""), r, 0.5) for i, r in (("2_Hammer3_v3_rr1_Mid", 0.75), ("1_Hammer_v3_rr1_Mid", 0.8))]
    slams = [one(V + f"Miscellania_Raw_Misc_1_metal_hit{i}.wav", r, 1.3) for i, r in ((7, 0.8), (9, 0.85), (6, 0.75), (10, 0.7))]
    chain = one(V + "Miscellania_Raw_Misc_1_chain_grind.wav", 0.85, 0.5)
    snare = [one(DRUM + f"Snare_Drum_Rope_Tension_Low_RopeSnare_low_sn_Main_vl3_rr{i}.wav", 0.8, 0.6) for i in (1, 3)]
    kick = drive(thump(120, 47, 0.32, 0.07, 0.03, 0.4), 2.2)
    for bar in range(16):
        at, fill = bar * BAR, bar % 8 == 7
        hit = lambda x, eighth, gain, pan=0.0, space=0.25: tape.add(x, at + eighth * EIGHTH, gain + RNG.uniform(-0.8, 0.8), pan, space, 0.003)
        hit(kick, 0, -6, 0, 0.05)
        hit(big[bar % 2], 0, -8)
        if bar % 2:
            hit(kick, 3, -8, 0, 0.05)
        for k, loud in ((1, -12), (2, -9), (3, -4), (4, -10), (5, -6)):
            hit(skins[(bar + k) % 4], k, loud + (3 if fill else 0), 0.45 if k % 2 else -0.45)
        hit(anvils[bar % 2], 2, -12, -0.35, 0.5)
        hit(anvils[(bar + 1) % 2], 4, -10, 0.35, 0.5)
        hit(snare[bar % 2], 4, -5, 0.05, 0.4)
        if bar % 2 == 0:
            hit(slams[bar // 2 % 4], 0, -1, 0.2 if bar % 4 else -0.2, 0.55)
        for k in range(12):
            if k % 2 or bar % 4 == 3:
                hit(brake[k // 2 % 2], k / 2, -21 + 2 * (k % 4 == 3), 0.6 if k % 4 == 1 else -0.6, 0.3)
        if bar % 4 == 2:
            hit(chain, 5, -10, -0.5, 0.4)
        if fill:
            for k in range(6, 12):
                hit(skins[k % 4], k / 2, -12 + (k - 6) * 1.3, (k - 9) * 0.2)
                hit(snare[k % 2], k / 2, -12 + (k - 6) * 1.5, 0.05)
    x = twice(tape.done(1.1), lambda y: bell(bell(high(drive(y, 2.4), 40), 800, 3, 0.5), 3000, -1, 0.7))
    save("night-drums", x, -17, 80)


#: The tune over bars 17 to 24, one bar of four notes each.
TUNE = ("B5 B5 A5 G5", "B5 B5 A5 G5", "A5 A5 G5 E5", "G5 F#5 G5 E5", "B5 C6 B5 G5", "D6 C6 B5 G5", "C6 B5 A5 E5", "B5 A5 F#5 D#5")


def night_high():
    tape = Tape(32 * BAR)
    long_ = ("E4", "D4", "C4", "B3")
    for bar, root in enumerate(ROOTS):
        at, part = bar * BAR, bar // 8
        motif(tape, band.viola, bar, 4, -5, 0.3, 0.3)
        if part in (1, 3):
            motif(tape, band.violin, bar, 4, -7, -0.4, 0.35, True)
        if part in (0, 1, 3):
            motif(tape, band.violin, bar, 5, -9, -0.35, 0.35)
        if part == 1 and bar % 2 == 0:
            tape.add(band.horn.note(long_[bar % 8 // 2], 2 * BAR, 0.05, 0.3), at, -7, -0.3, 0.45)
            tape.add(band.bone.note(midi(long_[bar % 8 // 2]) - 12, 2 * BAR, 0.05, 0.3), at, -9, 0.3, 0.4)
        if part == 2:
            for (k, _), note in zip(WHEN, TUNE[bar % 8].split()):
                tape.add(band.violin.note(note, 0.3, release=0.25), at + k * EIGHTH, -4, -0.35, 0.4)
                tape.add(band.violin_trem.note(midi(note) - 12, 0.3, release=0.15), at + k * EIGHTH, -9, 0.1, 0.4)
        if part in (2, 3):
            for k, gain in ((0, -4), (3, -10 if bar % 2 else -99), (5, -8 if bar % 4 == 3 else -99)):
                if gain > -90:
                    for up, loud in ((12, 0), (19, -3), (24, -3)):
                        note = midi(root) + up
                        tape.add(band.bone_short.note(note + (0 if note < 64 else -12), 0.35, release=0.2), at + k * EIGHTH, gain + loud, 0.25, 0.4)
        if part == 3:
            rise = ("E5", "F#5", "G5", "A5", "B5", "C6", "D#6", "F#6")[bar % 8]
            tape.add(band.violin_trem.note(rise, BAR, 0.02, 0.15), at, -11 + bar % 8 * 0.7, -0.45, 0.45)
            tape.add(band.viola_trem.note(midi(rise) - 12, BAR, 0.02, 0.15), at, -12 + bar % 8 * 0.7, 0.45, 0.45)
        if bar % 4 == 0:
            tape.add(band.chimes.note(("E5", "E5", "E5", "G5", "E5", "B4", "E5", "G5")[bar // 4], 3.2, release=1.2), at, -9, 0.5, 0.6)
        if part == 0 and bar % 2 == 0:
            tape.add(band.violin_soft.note(("B5", "A5", "G5", "F#5")[bar // 2], 2 * BAR, 0.2, 0.3), at, -15, -0.5, 0.5)
    swell = one(S + "Suspended_Cymbal_1_susCymb1_cresc_2s.wav", 1.0, 2.1)
    for bar in (8, 16, 24, 32):
        tape.add(swell, bar * BAR - 1.95, -15, 0.2, 0.4)
    x = twice(tape.done(2.0), lambda y: bell(high(drive(y, 1.6), 120), 3200, -2, 0.6))
    save("night-high", x, -17, 72)


# ---- A boss ----

WRATH = "G2 F#2 G2 E2 F#2 D2 E2 E2  G2 A2 G2 F#2 E2 D2 F#2 B1".split()


def boss():
    tape = Tape(16 * BAR)
    timpani = [one(DRUM + f"Timpani_1_Hit_Timpani{i}_Hit_v4_rr1_Sum.wav", r, 1.4) for i, r in ((1, 82.41 / 92.5), (2, 123.47 / 122))]
    roll = one(DRUM + "Timpani_1_Roll_Timpani1_Roll_v5_rr1_Sum.wav", 82.41 / 92.5, 2.2)
    gong = one(S + "Gong_1_gong_f.wav", 0.7, 5)
    for bar, note in enumerate(WRATH):
        at, hold = bar * BAR, BAR * (1.9 if bar == 6 else 0.78)
        base = midi(note)
        if bar != 7:
            for player, up, gain, pan in ((band.tuba, 0, -5, 0.0), (band.bone, 0, -6, 0.35), (band.bone, 12, -6, -0.35), (band.bone, 7, -14, 0.15), (band.horn, 12, -11, -0.55)):
                tape.add(player.note(base + up, hold, 0.02, 0.2), at, gain, pan, 0.4, 0.01)
        for k, loud in enumerate((0, -7, -4, -1, -7, -3)):
            tape.add(saw("E1" if bar % 8 < 6 else "B1" if bar == 15 else "E1", EIGHTH * 0.7, 800 + 900 * (k in (0, 3)), 0.007), at + k * EIGHTH, -3 + loud * 0.8, 0, 0.06, 0)
            tape.add(band.bass.note("E1" if bar != 15 else "B1", 0.2, release=0.15), at + k * EIGHTH, -3 + loud, -0.1, 0.12)
        tape.add(timpani[bar == 15], at, -7, 0.3, 0.4)
        if bar % 2:
            tape.add(timpani[1], at + 4 * EIGHTH, -10, 0.3, 0.4)
            tape.add(timpani[1], at + 5 * EIGHTH, -9, 0.3, 0.4)
        if bar % 4 == 0:
            tape.add(band.chimes.note("E4", 4, release=1.5), at, -7, -0.45, 0.6)
            tape.add(band.pedal.note("E2", 4 * BAR, 0.1, 0.4), at, -13, 0, 0.4)
        if bar % 2 == 0:
            tape.add(band.violin_trem.note("E5", 2 * BAR, 0.3, 0.3), at, -14, -0.5, 0.5)
            tape.add(band.violin_trem.note("F5" if bar % 8 in (2, 4) else "D#5", 2 * BAR, 0.5, 0.3), at, -16, 0.5, 0.5)
    tape.add(gong, 0, -9, 0, 0.5)
    tape.add(roll, 14 * BAR, -13, 0.2, 0.4)
    x = twice(tape.done(1.9), lambda y: bell(high(drive(y, 2.0), 36), 300, -2, 0.7))
    save("boss", x, -16, 80)


# ---- Before dusk ----

def quiet():
    """The bed of the title and of the day: a hollow fifth, metal in the distance, and something that isn't right."""
    length = 32.0
    tape = Tape(length)
    for k in range(4):
        at = k * 8.0
        tape.add(band.bass_soft.note("E1", 8, 1.5, 2.0), at, -4, 0.1, 0.4)
        tape.add(band.bass_soft.note("B1", 8, 2.0, 2.0), at + 3.5, -9, -0.2, 0.4)
        tape.add(band.cello_soft.note("E2", 6, 2.0, 2.0), at + 1, -13, 0.35, 0.6)
        tape.add(band.cello_soft.note(("B2", "B2", "C3", "B2")[k], 6, 2.5, 2.0), at + 4, -17, -0.35, 0.6)
    for at, note, gain, pan in ((2.0, "E4", -15, -0.5), (9.5, "B4", -18, 0.6), (13.0, "F#4", -17, 0.2), (18.5, "E4", -15, 0.5), (22.0, "C5", -19, -0.6), (27.0, "B4", -17, -0.2)):
        tape.add(band.bowed.note(note, 4.5, 0.6, 2.0), at, gain + 4, pan, 1.0)
    for at, note, gain, pan in ((5.0, "B5", -24, 0.7), (16.5, "F#5", -23, -0.7), (24.5, "E5", -23, 0.6)):
        tape.add(band.violin_soft.note(note, 4, 1.8, 2.0), at, gain + 5, pan, 1.0)
    groaning = one(S + "Brake_Drum_BrakeDrum1_Bowed_rr2_Mid.wav", 164.81 / 1048.5 * 2)
    tape.add(low(groaning[: int(9 * SR)], 2200), 11.0, -19, 0.45, 1.2)
    far = [low(one(V + f"Miscellania_Raw_Misc_1_metal_hit{i}.wav", r, 2.0), 1500) for i, r in ((7, 0.6), (9, 0.55), (6, 0.5))]
    for at, i, gain, pan in ((6.7, 0, -13, -0.6), (14.9, 1, -15, 0.7), (21.3, 2, -13, 0.3), (29.6, 0, -16, -0.3)):
        tape.add(far[i], at, gain + 4, pan, 1.6)
    tape.add(low(one(S + "Gong_1_gong_p.wav", 0.5, 9), 900), 0.0, -14, 0, 0.8)
    x = twice(tape.done(3.2), lambda y: high(y, 36))
    save("quiet", x, -22, 56)


# ---- Short pieces ----

def milestone():
    """The night is over and the town still stands: bells, and a chord in E major."""
    tape = Tape(7.2, around=False)
    step = 0.2
    for k, note in enumerate(("B4", "E5", "F#5", "G#5", "B5")):
        tape.add(band.chimes.note(note, 4, release=2), k * step, -5 + k * 0.6, (k - 2) * 0.25, 0.5, 0.002)
    top = 5 * step + 0.1
    for note, gain, pan in (("E6", -1, 0), ("B5", -6, 0.4), ("G#5", -8, -0.4)):
        tape.add(band.chimes.note(note, 5, release=2.5), top, gain, pan, 0.6, 0.002)
        tape.add(band.chimes.note(note, 4, release=2.5), top + 6 * step, gain - 5, -pan, 0.6, 0.002)
    for player, note, gain, pan in ((band.tuba, "E2", -4, 0), (band.bone, "B2", -4, 0.3), (band.bone, "E3", -4, -0.3), (band.bone, "G#3", -4, 0.4), (band.horn, "B3", -4, -0.5), (band.horn, "E4", -5, -0.2)):
        tape.add(player.note(note, 3.6, 0.03, 1.6), top, gain, pan, 0.5, 0.008)
    tape.add(band.violin_trem.note("E5", 3.8, 0.05, 1.8), top, -9, -0.4, 0.5)
    tape.add(band.violin_trem.note("B4", 3.8, 0.05, 1.8), top, -9, 0.4, 0.5)
    tape.add(one(DRUM + "Bass_Drum_2_bassdrum_hit_ff.wav", 0.9, 2), top, -3, 0, 0.4)
    tape.add(one(DRUM + "Timpani_1_Roll_Timpani1_Roll_v5_rr1_Sum.wav", 82.41 / 92.5, 1.1)[::-1], 0.05, -10, 0.2, 0.4)
    tape.add(one(S + "Clash_Cymbals_1_cymbal_crash1_ff2.wav", 0.9, 4), top, -10, 0.1, 0.4)
    tape.add(one(S + "Sleigh_Bells_sleighbell1_shake1.wav", 1.0, 2.6), top, -17, -0.3, 0.4)
    save("milestone", finish(tape.done(2.4), 2.0), -16, 72, loop=False)


def finish(x, fade):
    n = int(fade * SR)
    x[-n:] *= (np.linspace(1, 0, n) ** 1.5)[:, None]
    return high(drive(x, 1.4), 34)


def the_end():
    """HQ has fallen: the brass goes down step by step, the bell tolls, and a music box runs out."""
    tape = Tape(11.5, around=False)
    for k, (note, at, hold) in enumerate((("G2", 0.0, 0.95), ("F#2", 1.0, 0.95), ("G2", 2.0, 0.95), ("E2", 3.0, 4.2))):
        for player, up, gain, pan in ((band.tuba, 0, -2, 0), (band.bone, 0, -4, 0.35), (band.bone, 12, -6, -0.35), (band.horn, 12, -9, -0.5)):
            tape.add(player.note(midi(note) + up, hold, 0.03, 0.25 if k < 3 else 2.2), at, gain, pan, 0.5, 0.01)
        tape.add(one(DRUM + "Bass_Drum_2_bassdrum_hit_f.wav", 0.8, 1.6), at, -5, 0, 0.5)
    tape.add(one(S + "Gong_1_gong_fff.wav", 0.62, 8), 3.0, -5, 0, 0.5)
    tape.add(band.bass_long.note("E1", 5, 0.1, 2.5), 3.0, -5, 0, 0.3)
    tape.add(band.cello_trem.note("B2", 4, 0.1, 2.5), 3.0, -9, 0.3, 0.5)
    tape.add(band.cello_trem.note("C3", 3.2, 0.8, 2.0), 3.4, -13, -0.3, 0.5)
    for at, gain in ((3.05, -5), (6.2, -10)):
        tape.add(band.chimes.note("E4", 5, release=3), at, gain, -0.2, 0.7)
    for at, note in ((6.0, "E6"), (6.45, "B6"), (6.95, "B6"), (7.55, "A6"), (8.3, "G6"), (9.35, "F#6")):
        tape.add(band.glock.note(note, 1.6, release=0.8), at, -17, 0.25, 0.9)
    save("end", finish(tape.done(3.0), 2.6), -17, 64, loop=False)


PIECES = {"quiet": quiet, "night-low": night_low, "night-drums": night_drums, "night-high": night_high, "boss": boss, "milestone": milestone, "end": the_end}
OUT.mkdir(parents=True, exist_ok=True)
for name, piece in PIECES.items():
    if not WANTED or name in WANTED:
        piece()
far_off = [c for _, c in OFF if abs(c) >= 20]
print(len(OFF), "notes put in tune;", len(far_off), "were 20 cents or more off:", sorted(far_off))
