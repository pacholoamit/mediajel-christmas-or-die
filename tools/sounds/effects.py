"""Makes every effect of the game from CC0 recordings. Usage: python3 -I effects.py <downloads> <output> [name...]

The recordings themselves aren't kept with the game: CREDITS.md links to all of them. <downloads> has a folder for each, unpacked:
firearm, bang (25 bang / firework), metalwood (100 metal and wood), break75 (75 breaking), sfx1 and sfx2 (100 CC0 SFX, #2),
creature1 and creature2 (80 creature SFX, #2), growls, psi (Metal Clang Explosions Zing), scifi50, chunky, sea (Battle at sea),
expl4 (Explosions), elec (Electricity Game Sound Pack), spark (Electricity Sound Effects), zombies, zombiemoans, ghoul, undead,
qimpact (Impact), metalint (Metal Interactions), breaker, storm, and VCSL and VSCO-2-CE with every path flattened: spaces and slashes as _.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
from kit import RNG, SR, bell, cut, db, drive, fall, hiss, high, low, mix, norm, pitch, read, save, thump

DOWN, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
WANTED = set(sys.argv[3:])
GUNS = "firearm/x/Prepared SFX Library/"
METAL, BREAK, SFX, SFX2, FIRE = "metalwood/x/", "break75/x/", "sfx1/x/", "sfx2/x/sfx100v2_", "bang/x/"
ORCH, MORE = "VCSL/", "VSCO-2-CE/"
STRUCK = ORCH + "Idiophones_Struck_Idiophones_"
RAW = MORE + "Miscellania_Raw_Misc_1_"
REPORT = []


def get(name, channel=None, ss=0.0, t=None):
    return read(DOWN / name, channel, ss, t)


def make(name, x, loud=-14, kbps=48, rate=32000):
    if WANTED and name not in WANTED:
        return
    size, got, peak = save(x, OUT / f"{name}.mp3", loud, kbps, rate)
    REPORT.append((name, len(x) / SR, size, got, peak))


def broken(name):
    """The breaking and falling pack has its files one folder deeper."""
    return next((DOWN / "break75").glob(f"**/*{name}.ogg")).relative_to(DOWN).as_posix()


# ---- Guns ----

def shot(near, at, channel, far, far_at, far_channel, length=0.42, weight=-13, sub=(135, 66), rate=1.0, edge=2.0):
    """A crack from beside the muzzle, the street from farther off, and a push of low end."""
    crack = cut(high(get(GUNS + near, channel, at - 0.05, 0.5), 70), 0.17, 0.11, -16, 0.0004)
    street = cut(high(get(GUNS + far, far_channel, far_at - 0.05, 1.2), 95), length, length * 0.7, -20, 0.0006)
    x = mix((pitch(crack, rate), 0, 0), (pitch(street, rate), -4, 0.003), (thump(*sub, 0.17, 0.034, 0.02), weight, 0.0015))
    return cut(low(bell(drive(x, edge), 3300, -1.5, 0.8), 12500), length, length * 0.5, -40, 0.0004)


def guns():
    ak, ar = "AK-47/C_28P.wav", "AR-15/D_32P.wav"
    ak_far, ar_far = "AK-47/C_31P.wav", "AR-15/D_24P.wav"
    make("gun-1", shot(ak, 0.61, 0, ar_far, 0.54, 0), kbps=64)
    make("gun-2", shot(ak, 3.25, 1, ak_far, 4.40, 1), kbps=64)
    make("gun-3", shot(ar, 0.70, 0, ar_far, 3.91, 0), kbps=64)
    make("gun-4", shot(ak, 6.02, 0, ak_far, 0.33, 0), kbps=64)
    make("gun-5", shot(ar, 5.64, 1, ar_far, 3.91, 1), kbps=64)
    make("rifle-1", shot("Mosin Nagant/M_26P.wav", 1.13, 0, "Mosin Nagant/M_26P.wav", 1.13, 1, 0.6, -11, (118, 56)), kbps=56)
    make("rifle-2", shot("SKS/U_14P.wav", 3.57, 0, "SKS/U_19P.wav", 8.01, 1, 0.55, -12, (122, 58)), kbps=56)


# ---- Blasts ----

def blasts():
    tube = low(get(SFX + "metal_08.ogg"), 900)
    puff = hiss(0.4, 0.05, 250, 2600)
    make("mortar-1", cut(drive(mix((thump(112, 52, 0.5, 0.06, 0.03), -5, 0), (get(FIRE + "bang_03.ogg"), 0, 0), (tube, -6, 0.002), (puff, -9, 0)), 1.5), 0.6, 0.35))
    make("mortar-2", cut(drive(mix((thump(104, 48, 0.5, 0.065, 0.035), -5, 0), (pitch(get(FIRE + "bang_08.ogg"), 0.8), 0, 0), (pitch(tube, 0.9), -5, 0.002), (puff, -8, 0)), 1.5), 0.65, 0.4))

    rubble = pitch(get(broken("rock_falling_03")), 0.75)
    scrap = pitch(get(broken("metal_falling_01")), 0.7)
    bricks = pitch(get(broken("falling_04")), 0.7)
    chunky = get("chunky/a.mp3")
    for name, body, rate, sub, rest, crack in (
        ("blast-1", get("sea/cannon_fire_1.ogg"), 1.0, (92, 33), rubble, "bang_04"),
        ("blast-2", get("expl4/explosion1_0.ogg"), 0.8, (84, 30), scrap, "bang_10"),
        ("blast-3", get("sea/cannon_hit_cannon_1.ogg"), 0.85, (100, 36), bricks, "cannon_03"),
    ):
        fire = cut(pitch(chunky, rate * 0.9), 2.4, 1.6, -26)
        roll = low(cut(pitch(body, rate), 2.2, 1.5, -26), 5200)
        front = cut(get(FIRE + crack + ".ogg"), 0.16, 0.12, -18, 0.0005)
        air = low(hiss(2.0, 0.28, 60, 900), 700)
        x = mix((drive(thump(*sub, 1.5, 0.2, 0.08, 0.4), 2.5), -8, 0), (high(fire, 90), 0, 0), (bell(high(roll, 100), 600, 6, 0.6), -2, 0.004), (front, -2, 0), (high(air, 140), -8, 0.04), (rest, -14, 0.3))
        make(name, cut(low(bell(drive(x, 2.2), 1500, 4, 0.5), 9500), 2.3, 1.3, -30, 0.0006), kbps=56)

    fall_1 = mix((drive(thump(82, 40, 1.0, 0.14, 0.06), 2.5), -9, 0), (pitch(get(METAL + "metal_falling_01.ogg"), 0.62), -7, 0.12), (pitch(get(RAW + "metal_hit7.wav"), 0.8), 0, 0),
                 (pitch(rubble, 0.8), -9, 0.18), (pitch(get(METAL + "wood_breaking_01.ogg"), 0.7), -10, 0.03), (scrap, -10, 0.42))
    fall_2 = mix((drive(thump(76, 38, 1.0, 0.15, 0.06), 2.5), -9, 0), (pitch(get(SFX + "metal_12.ogg"), 0.7), -4, 0.05), (pitch(get(RAW + "metal_hit6.wav"), 0.72), 0, 0),
                 (pitch(bricks, 0.85), -7, 0.2), (pitch(get(broken("wood_breaking_03")), 0.65), -10, 0), (pitch(get(METAL + "metal_falling_02.ogg"), 0.55), -14, 0.5))
    make("collapse-1", cut(drive(high(fall_1, 48), 1.7), 1.7, 0.8, -30))
    make("collapse-2", cut(drive(high(fall_2, 48), 1.7), 1.8, 0.8, -30))


# ---- Lightning and frost ----

def weather_guns():
    snaps, crackle = get("elec/snaploop.wav"), get("spark/continuousspark.wav")
    strike = get("spark/spark.wav")
    for name, at, sub, rate in (("zap-1", 0.4, (210, 55), 1.0), ("zap-2", 2.1, (170, 48), 0.86)):
        arc = np.tile(pitch(crackle, rate * 0.7), 4)[: int(0.5 * SR)] * fall(0.5, 0.09)
        buzz = drive(np.sin(2 * np.pi * 120 * rate * np.arange(int(0.45 * SR)) / SR), 6) * fall(0.45, 0.07) * (0.6 + 0.4 * RNG.random(int(0.45 * SR)))
        x = mix((strike, 0, 0), (snaps[int(at * SR): int((at + 0.55) * SR)] * fall(0.55, 0.12), -4, 0.01), (arc, -6, 0), (high(low(buzz, 3000), 200), -4, 0), (thump(*sub, 0.25, 0.04, 0.02), -11, 0))
        make(name, cut(low(bell(drive(x, 1.5), 7000, -5, 0.7), 12000), 0.6, 0.35, -40, 0.0005), kbps=64, rate=44100)
    ice = [get(broken(n)) for n in ("glass_breaking_04", "glass_falling_02", "glass_breaking_03")]
    gust = get(SFX2 + "air_01.ogg", ss=0.2, t=0.8)
    for name, a, b, rate in (("frost-1", 0, 1, 0.62), ("frost-2", 2, 1, 0.55)):
        x = mix((low(cut(gust, 0.7, 0.5), 5200), 0, 0), (low(pitch(ice[a], rate), 7000), -5, 0.03), (low(pitch(ice[b], rate * 1.2), 6500), -10, 0.12), (hiss(0.5, 0.09, 300, 1500), -3, 0))
        make(name, cut(bell(x, 5000, -4, 0.7), 0.75, 0.45, -36))


# ---- The dead ----

VOICES = [f"zombies/x/zombies/zombie-{i}.wav" for i in (1, 2, 4, 9, 10, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23)]


def throat(x, rate, body=3.0):
    return low(bell(high(pitch(x, rate), 65), 180, body, 0.8), 6500)


def dead():
    moans = "zombiemoans/a.ogg"
    takes = [(get(VOICES[8]), 0.86, 1.6), (get(VOICES[9]), 0.9, 1.7), (get(VOICES[10]), 0.82, 1.4), (get(moans, ss=3.45, t=2.4), 0.88, 1.9), (get(moans, ss=14.6, t=1.2), 0.85, 1.2), (get(VOICES[13]), 0.8, 1.4), (get("undead/x/undead-3.ogg"), 0.62, 1.9)]
    for i, (x, rate, length) in enumerate(takes, 1):
        make(f"groan-{i}", cut(throat(x, rate), length, 0.35, -32, 0.004))
    meat = [get(f"qimpact/x/qubodupImpact/qubodupImpactMeat0{i}.flac") for i in (1, 2)]
    for i, voice in enumerate((get(VOICES[5]), get(VOICES[11])), 1):
        make(f"bite-{i}", cut(mix((throat(voice, 0.95), 0, 0), (low(meat[i - 1], 5000), -3, 0.06), (low(get(METAL + "wood_cracking_02.ogg"), 5000), -12, 0.1)), 0.65, 0.25, -30))
    for i, (hit, rate, chip) in enumerate((("metal_hit6", 0.95, "wood_cracking_04"), ("metal_hit7", 1.0, "metal_sheet_02"), ("metal_hit8", 0.9, "wood_cracking_02"), ("metal_hit9", 0.92, "metal_sheet_05")), 1):
        x = mix((pitch(get(RAW + hit + ".wav"), rate), 0, 0), (low(get(METAL + chip + ".ogg"), 5000), -12, 0.015), (thump(115, 58, 0.18, 0.035), -7, 0))
        make(f"wall-{i}", cut(low(drive(x, 1.5), 7000), 0.6, 0.4, -26))


def swarm(seconds=10.0, voices=130):
    """A crowd on a loop: many throats at different distances, laid around a circle so that there's no seam."""
    n = int(seconds * SR)
    out = np.zeros(n)
    long_ones = [get("ghoul/a.ogg"), get("zombiemoans/a.ogg")]
    short_ones = [norm(get(v)) for v in VOICES] + [norm(get(f"undead/x/undead-{i}.ogg")) for i in (1, 2, 3)]
    for k in range(voices):
        if k % 5 == 0:
            source = long_ones[k // 5 % 2]
            at = RNG.integers(0, len(source) - 3 * SR)
            x = norm(source[at: at + int(2.5 * SR)] * np.hanning(int(2.5 * SR)))
        else:
            x = short_ones[RNG.integers(len(short_ones))]
        far = RNG.random()
        x = low(high(pitch(x, RNG.uniform(0.62, 0.95)), 70), 3200 - 2500 * far) * db(-14 * far)
        x = x[:n]
        np.add.at(out, (RNG.integers(n) + np.arange(len(x))) % n, x)
    steps = [norm(low(get(SFX2 + f"footstep_wet_0{i}.ogg"), 1800)) for i in (1, 2, 3)]
    for _ in range(150):
        x = pitch(steps[RNG.integers(3)], RNG.uniform(0.6, 0.9)) * db(-17 - 8 * RNG.random())
        np.add.at(out, (RNG.integers(n) + np.arange(len(x))) % n, x)
    make("swarm", loop(level(out)), -20, 56)


def level(x, window=0.8):
    """Evens out slow swells, around the loop."""
    n = int(window * SR)
    e = np.concatenate([x[-n:], x, x[:n]]) ** 2
    c = np.convolve(e, np.hanning(n) / np.hanning(n).sum(), "same")[n:-n]
    return x / np.sqrt(c + 1e-9) ** 0.7


PAD = 0.1


def loop(x):
    """Adds a bit of the other end on both sides: the page loops from PAD to PAD + length, so that padding by the encoder doesn't matter."""
    n = int(PAD * SR)
    return np.concatenate([x[-n:], x, x[:n]])


def around(x, seconds, cross):
    """Cuts a loop of `seconds` out of a longer recording with an even crossfade."""
    n, k = int(seconds * SR), int(cross * SR)
    y, w = x[:n].copy(), np.linspace(0, np.pi / 2, k)
    y[:k] = x[:k] * np.sin(w) + x[n: n + k] * np.cos(w)
    return y


def beds():
    storm = get("storm/a.flac", ss=70, t=13)
    make("wind", loop(level(around(low(bell(high(storm, 110), 480, 5, 0.7), 5000), 10, 2))), -20, 48)
    engine = get(SFX2 + "loop_machine_01.ogg")
    make("diesel", loop(around(low(high(engine, 38), 2200), 4, 0.8)), -20, 40, 24000)
    swarm()


# ---- Signals ----

def horn():
    """One long call from the works' roof, on E and B."""
    brass = [("Tuba_sus_Tuba3_sus_D#1_v3_rr1_Mid", 2 ** (1 / 12), 0), ("Tenor_Trombone_sus_tenortbn_sus_D#1_v3_1", 2 ** (1 / 12), -2), ("Tenor_Trombone_sus_tenortbn_sus_A#1_v3_1", 2 ** (1 / 12), -3), ("Tenor_Trombone_sus_tenortbn_sus_A#1_v3_1", 2 ** (1 / 12) * 1.006, -6)]
    layers = [(pitch(get(MORE + "Brass_" + n.replace("#", "s") + ".wav"), r), g, 0.0) for n, r, g in brass]
    x = cut(mix(*layers), 2.7, 0.5, -26)
    rise = np.minimum(1, np.arange(len(x)) / (0.12 * SR))
    make("horn", bell(low(drive(x * rise, 3.2), 4200), 420, 4, 0.9), -14)


def siren(seconds=5.2):
    """An air-raid siren: two rotors a minor third apart (E and G) that spin up and run down."""
    t = np.arange(int(seconds * SR)) / SR
    spin = np.clip(1 - np.exp(-t / 0.55), 0, 1) * np.where(t < 3.0, 1, np.exp(-(t - 3.0) / 1.6))
    out = np.zeros(len(t))
    for hertz, gain in ((329.63, 1.0), (392.0, 0.85)):
        turn = 2 * np.pi * np.cumsum(hertz * spin + 12) / SR
        out += gain * sum(np.sin(k * turn) / k ** 0.8 for k in range(1, 9))
    wind_ = hiss(seconds, 99, 400, 3000) * 0.18
    x = (norm(out) + wind_) * np.clip(spin * 1.15, 0, 1) ** 1.6
    x = bell(low(high(drive(x, 1.8), 260), 2700), 900, 5, 0.8)
    make("siren", cut(x, seconds, 1.0, -50, 0.02), -16)


def ring(name, note, rate=1.0):
    return pitch(get(STRUCK + name.replace("*", note) + ".wav"), rate)


def signals():
    horn()
    siren()
    bells = "Tubular_Bells_1_chimes_"
    toll = mix((ring(bells + "E3_ff_rr2", ""), 0, 0), (ring(bells + "E4_ff_rr2", "", 0.5), -5, 0), (ring(bells + "E3_pp_rr1", "", 1.4983), -9, 0.55))
    make("dawn", cut(low(toll, 5200), 3.4, 2.4, -26), -17)
    gong = mix((pitch(get(STRUCK + "Gong_1_gong_f.wav"), 0.62), 0, 0), (drive(thump(66, 41, 1.6, 0.3, 0.1), 2.5), -8, 0), (pitch(get(ORCH + "Membranophones_Struck_Membranophones_Bass_Drum_2_bassdrum_hit_ff.wav"), 0.85), -1, 0))
    make("dusk", cut(low(high(drive(gong, 1.8), 38), 4500), 3.2, 2.2, -26), -14, 40, 24000)
    chord = [(ring(bells + "E4_ff_rr2", ""), 0, 0.0), (ring(bells + "F#3_fff_rr1".replace("#", "s"), "", 2 ** (13 / 12)), -2, 0.09), (ring(bells + "D4_ff_rr2", "", 2 ** (9 / 12)), -3, 0.18), (ring("Anvil_Anvil_Hit2_v2_rr1_Mid", "", 0.75), -10, 0.0), (thump(110, 55, 0.3, 0.06), -5, 0)]
    make("level", cut(low(mix(*chord), 9500), 1.9, 1.3, -26), -15)
    stab = [(pitch(get(MORE + f"Brass_Tenor_Trombone_stac_tenortbn_stac_{n}_v4_rr1.wav"), r), g, 0.02) for n, r, g in (("As0", 2 ** (6 / 12), 0), ("As1", 2 ** (1 / 12), -2), ("As1", 2 ** (6 / 12), -3))]
    make("ability", cut(drive(high(mix(*stab, (drive(thump(98, 41, 0.6, 0.1), 2.5), -8, 0), (ring("Brake_Drum_BrakeDrum2_Susp_v2_rr1_Mid", "", 0.7), -7, 0)), 48), 1.8), 1.1, 0.6, -30), -14)
    t = np.linspace(0, 1, int(3.0 * SR))
    bells_ = get(STRUCK + "Sleigh_Bells_sleighbell1_shake1.wav", t=4)[: len(t)]
    jet = np.pad(pitch(get("scifi50/x/rocket_01.ogg"), 0.72), (0, len(t)))[: len(t)]
    hump = np.exp(-((t - 0.5) / 0.24) ** 2)
    make("sleigh", cut(low(mix((norm(bells_) * hump, 0, 0), (high(norm(jet), 130) * np.exp(-((t - 0.45) / 0.3) ** 2), -1, 0)), 9000), 3.0, 0.6, -46, 0.01), -15)


# ---- Hands and buttons ----

def hands():
    slam, turn = get(METAL + "metal_slam_01.ogg"), get(METAL + "tools_10.ogg")
    knocks = [low(get(METAL + f"hammer_0{i}.ogg"), 6500) for i in (1, 4)]
    make("place-1", cut(mix((slam, 0, 0), (thump(130, 62, 0.2, 0.04), -4, 0), (low(turn, 6000), -13, 0.08), (knocks[1], -8, 0.26), (knocks[1], -10, 0.40)), 0.7, 0.2, -30))
    make("place-2", cut(mix((pitch(slam, 0.88), 0, 0), (thump(118, 56, 0.2, 0.045), -4, 0), (knocks[0], -9, 0.20), (low(get(METAL + "tools_04.ogg"), 6000), -14, 0.1), (knocks[1], -9, 0.38)), 0.75, 0.2, -30))
    make("sell", cut(mix((low(get(RAW + "chain_grind.wav"), 6500), -2, 0), (get(METAL + "metal_open_01.ogg"), -5, 0.1), (get(SFX + "slam_02.ogg"), 0, 0.42), (low(get(METAL + "keys_05.ogg"), 8000), -10, 0.5)), 0.95, 0.25, -30), -15)
    t = np.arange(int(0.26 * SR)) / SR
    buzz = low(np.sign(np.sin(2 * np.pi * 87.3 * t)) + np.sign(np.sin(2 * np.pi * 92.5 * t)), 2400) * np.minimum(1, (0.26 - t) / 0.05)
    make("refuse", cut(mix((high(get(SFX + "door_close_03.ogg"), 110), 0, 0), (high(buzz, 160), -3, 0.02)), 0.36, 0.12, -30), -16)
    make("cash", cut(low(mix((get(METAL + "keys_04.ogg"), 0, 0), (get(STRUCK + "Sleigh_Bells_sleighbell2_hit_2.wav"), -7, 0.02), (get(METAL + "lock_open_01.ogg"), -6, 0.0)), 8500), 0.5, 0.25, -30), -17)
    for i, (voice, rate) in enumerate((("human_05", 0.92), ("human_07", 0.88)), 1):
        make(f"hurt-{i}", cut(mix((low(get(f"creature2/x/{voice}.ogg"), 4500), 0, 0), (get("qimpact/x/qubodupImpact/qubodupImpactMeat02.flac"), -6, 0)), 0.55, 0.25, -30), -15)
    make("button", cut(high(low(get("breaker/x/switch on.wav"), 7000), 200), 0.13, 0.07, -24, 0.0005), -18)
    make("pick", cut(mix((get("metalint/x/metal_interactions/metal_button_press2.wav"), 0, 0), (get(SFX + "metal_09.ogg"), -3, 0.05), (low(get(METAL + "keys_02.ogg"), 7000), -14, 0.05)), 0.5, 0.3, -26), -16)
    glock = get(STRUCK + "Glockenspiel_glock_medium_G5_01.wav")
    make("door", cut(mix((low(get(SFX + "paper_02.ogg"), 7000), -3, 0), (pitch(get(METAL + "wood_close_01.ogg"), 0.85), 0, 0.34), (pitch(glock, 2 ** (4 / 12)), -9, 0.36), (pitch(glock, 2 ** (-3 / 12)), -11, 0.50)), 1.4, 0.7, -30), -16)
    box = get(STRUCK + "Glockenspiel_glock_medium_C5_01.wav")
    make("box", cut(mix((box, 0, 0), (pitch(box, 2.003), -17, 0), (high(low(get("breaker/x/switch off.wav"), 6000), 900), -27, 0)), 1.7, 1.2, -26, 0.0008), -16, 56)
    chime = ORCH + "Idiophones_Struck_Idiophones_Hand_Chimes_sus_{}_r01_main.wav"
    make("ready", cut(mix((get(chime.format("E4")), 0, 0), (get(chime.format("E5")), -6, 0.09), (pitch(glock, 2 ** (-3 / 12)), -14, 0.09)), 0.9, 0.6, -26), -18)
    clank = ring("Brake_Drum_BrakeDrum2_Hammer3_v3_rr1_Mid", "", 0.72)
    make("warn", cut(drive(mix((clank, 0, 0), (clank, -1, 0.17), (clank, -3, 0.34), (thump(140, 70, 0.12, 0.03), -9, 0)), 1.4), 0.8, 0.35, -26), -16)
    make("clang-1", cut(low(ring("Brake_Drum_BrakeDrum1_Susp_v1_rr1_Mid", "", 0.8), 7500), 0.9, 0.6, -26), -17)
    make("clang-2", cut(mix((pitch(get(RAW + "metal_hit8.wav"), 0.75), 0, 0), (ring("Brake_Drum_BrakeDrum2_Susp_v1_rr1_Mid", "", 0.8), -4, 0)), 1.4, 0.9, -26), -16)


# ---- The heroes' own weapons ----

def arms():
    colt, colt_far = "1911/A_42P.wav", "Model 1894/L_23P.wav"
    make("cannon", shot(colt, 0.94, 0, colt_far, 0.57, 1, 0.75, -13, (150, 58), 0.82, 3.2), kbps=56)
    walther, walther_far = "Walther PPQ/X_39P.wav", "Walther PPQ/X_31P.wav"
    for i, (at, side) in enumerate(((1.4, 0), (6.44, 1)), 1):
        make(f"pistol-{i}", shot(walther, at, side, walther_far, 1.08, side, 0.24, -23, (190, 110), 1.12), kbps=56)
    ppsh, ppsh_far = "PPSh/P_30P.wav", "AK-47/C_31P.wav"
    for i, at in enumerate((0.97, 8.24), 1):
        make(f"heavy-{i}", shot(ppsh, at, i - 1, ppsh_far, 4.40, i - 1, 0.25, -13, (140, 66), 0.72, 3.2), kbps=56)
    pump = low(get(METAL + "lock_open_01.ogg"), 6500)
    boom = shot("Mossberg/N_26P.wav", 0.78, 0, "Nova/O_21P.wav", 0.43, 1, 0.7, -14, (140, 56), 0.92, 3.2)
    make("shotgun", cut(mix((boom, 0, 0), (pitch(pump, 0.9), -17, 0.30)), 0.8, 0.35, -40, 0.0005), kbps=56)

    crackle, snaps = get("spark/continuousspark.wav"), get("elec/snaploop.wav")
    for i, (at, rate) in enumerate(((1.1, 1.25), (3.3, 1.1)), 1):
        t = np.arange(int(0.32 * SR)) / SR
        whip = np.sin(2 * np.pi * np.cumsum(300 + 2600 * np.exp(-t / 0.03)) / SR) * fall(0.32, 0.03)[: len(t)]
        arc = np.tile(pitch(crackle, rate), 3)[: int(0.35 * SR)] * fall(0.35, 0.06)
        x = mix((get("spark/spark.wav"), 0, 0), (whip, -7, 0), (arc, -3, 0.01), (snaps[int(at * SR): int((at + 0.35) * SR)] * fall(0.35, 0.09), -5, 0.02), (thump(190, 80, 0.15, 0.03), -10, 0))
        make(f"arc-{i}", cut(low(bell(drive(x, 1.5), 7000, -6, 0.7), 11000), 0.4, 0.22, -40, 0.0005), kbps=56)

    tube = low(get(SFX + "metal_08.ogg"), 1400)
    make("launcher", cut(drive(mix((thump(230, 95, 0.28, 0.035, 0.02), -5, 0), (pitch(tube, 1.25), 0, 0), (hiss(0.25, 0.03, 300, 3000), -3, 0), (low(pump, 5000), -13, 0.16)), 1.6), 0.45, 0.25, -36))
    rise = np.linspace(0, 1, int(0.9 * SR))
    burn = high(low(hiss(0.9, 0.35, 500, 6000) * np.minimum(1, rise * 12) * (0.75 + 0.25 * np.interp(np.arange(len(rise)), np.arange(0, len(rise), 700), RNG.random(len(np.arange(0, len(rise), 700))))), 5500), 500)
    make("flare", cut(mix((pitch(get(FIRE + "fw_03.ogg"), 1.1), 0, 0), (burn, -5, 0.03), (thump(180, 85, 0.2, 0.035), -5, 0)), 1.0, 0.6, -34))
    for i, (knock, rate) in enumerate((("hammer_01", 1.3), ("hammer_04", 1.45)), 1):
        air = hiss(0.14, 0.022, 1200, 7500)
        make(f"nail-{i}", cut(drive(mix((pitch(low(get(METAL + knock + ".ogg"), 8000), rate), 0, 0), (air, -5, 0.006), (thump(210, 120, 0.1, 0.02), -5, 0)), 1.6), 0.24, 0.12, -30, 0.0005), kbps=56)

    t = np.arange(int(0.7 * SR)) / SR
    hum = sum(np.sign(np.sin(2 * np.pi * 110 * k * t + k)) for k in (1, 1.498, 2.005))
    hum = low(high(hum * (0.8 + 0.2 * np.sin(2 * np.pi * 23 * t)), 180), 2200) * np.minimum(1, t / 0.05)
    sizzle = high(np.tile(pitch(crackle, 0.8), 5)[: len(t)], 1800)
    make("beam", cut(mix((hum, 0, 0), (sizzle, -9, 0)), 0.7, 0.45, -40, 0.002))
    for i, (body, half) in enumerate(((0.55, 0.22), (0.7, 0.26)), 1):
        n = int(0.9 * SR)
        gusts = np.interp(np.arange(n), np.arange(0, n, 900), 0.45 + 0.55 * RNG.random(len(np.arange(0, n, 900))))
        roar = low(RNG.standard_normal(n), 1100 * body + 300) * gusts * np.minimum(1, np.arange(n) / SR / 0.04) * fall(0.9, half)[:n]
        spit_ = high(low(RNG.standard_normal(n), 6000), 1500) * gusts ** 3 * fall(0.9, half * 0.7)[:n]
        make(f"flame-{i}", cut(drive(mix((high(roar, 90), 0, 0), (spit_, -9, 0.01), (pitch(get(FIRE + "fw_05.ogg"), 0.7), -8, 0)), 1.6), 0.85, 0.45, -36, 0.003))
    glass = get(broken("glass_breaking_04"))
    make("ice", cut(mix((low(pitch(glass, 1.15), 8500), 0, 0.01), (hiss(0.3, 0.05, 1500, 7000), -7, 0), (thump(260, 130, 0.12, 0.025), -8, 0)), 0.45, 0.28, -34))
    links = get(RAW + "chain_loop.wav", t=1.2)
    make("chains", cut(drive(mix((low(links, 6500), 0, 0), (pitch(get(RAW + "metal_hit3.wav"), 0.8), -5, 0.05), (hiss(0.25, 0.05, 250, 2000), -10, 0)), 1.6), 0.6, 0.3, -30))


# ---- New among the dead ----

def choir(notes, seconds, bend=0.0, vowel=((720, 9), (1150, 7), (2700, 5)), voices=5, shake=0.012):
    """Throats that sing: buzzing cords through the resonances of an open mouth, a little apart from each other."""
    t = np.arange(int(seconds * SR)) / SR
    out = np.zeros(len(t))
    for note in notes:
        for _ in range(voices):
            hertz = note * RNG.uniform(0.985, 1.015) * (1 + bend * (t / seconds) ** 2) * (1 + shake * np.sin(2 * np.pi * RNG.uniform(4.6, 6.4) * t + RNG.uniform(0, 6)))
            phase = np.cumsum(hertz) / SR + RNG.random()
            out += (2 * (phase % 1) - 1) * np.minimum(1, t / RNG.uniform(0.05, 0.3))
    breath = RNG.standard_normal(len(t)) * 0.15 * len(notes)
    dry = low(out + breath, 4200)
    for hertz, gain in vowel:
        dry = bell(dry, hertz, gain, 4)
    return norm(high(dry, 220))


def gallop(seconds, pace, rate=1.0):
    """Hooves on frozen ground, in threes."""
    hoof = mix((thump(170, 75, 0.14, 0.03, 0.02), -7, 0), (low(get("creature2/x/stomp_01.ogg"), 2500), -5, 0), (bell(high(get(METAL + "hammer_01.ogg", t=0.15), 250), 900, 6, 0.8), -1, 0), (hiss(0.07, 0.012, 500, 3500), -6, 0))
    out = np.zeros(int((seconds + 0.5) * SR))
    beat = 0.0
    while beat < seconds:
        for k, loud in ((0, -4), (1, -6), (2, 0)):
            x, i = norm(pitch(hoof, rate * RNG.uniform(0.9, 1.1))) * db(loud + RNG.uniform(-1.5, 1.5)), int((beat + k * pace / 4.2) * SR)
            x = x[: len(out) - i]
            out[i: i + len(x)] += x
        beat += pace
    return out


def newcomers():
    creature = "creature2/x/"
    meat = get("qimpact/x/qubodupImpact/qubodupImpactMeat02.flac")
    slime = [get(creature + f"slime_0{i}.ogg") for i in (2, 3)]
    make("burst", cut(drive(mix((pitch(meat, 0.7), 0, 0), (pitch(slime[0], 0.7), -3, 0.02), (thump(130, 48, 0.4, 0.06), -5, 0), (pitch(get("creature1/x/burp_02.ogg"), 0.6), -9, 0), (pitch(slime[1], 0.8), -8, 0.22), (hiss(0.5, 0.08, 200, 2600), -12, 0.01)), 1.8), 1.0, 0.5, -30))
    make("spit", cut(mix((pitch(get("creature1/x/spit_02.ogg"), 0.72), 0, 0), (pitch(slime[0], 1.0), -9, 0.12), (thump(180, 90, 0.12, 0.03), -12, 0.12)), 0.7, 0.35, -32))
    make("shriek", cut(low(bell(drive(mix((pitch(get("creature1/x/scream_01.ogg"), 0.92), 0, 0), (choir((880, 932), 1.3, 0.22, shake=0.03), -4, 0), (choir((1319,), 1.3, 0.12, shake=0.04), -10, 0.05)), 1.8), 3200, -4, 0.7), 7000), 1.4, 0.7, -34, 0.002))
    plate = get("psi/x/psii-metal-play-set-1/plate1.wav")
    make("shield", cut(mix((pitch(plate, 1.25), 0, 0), (hiss(0.1, 0.012, 2500, 9000), -10, 0), (pitch(get(RAW + "metal_hit2.wav"), 1.2), -6, 0)), 0.5, 0.35, -28, 0.0005))
    snort = throat(get(creature + "monster_20.ogg"), 0.72)
    make("ram", cut(drive(mix((gallop(1.0, 0.34, 1.05), 0, 0.12), (snort, -3, 0)), 1.5), 1.35, 0.35, -34))
    make("tunneler", cut(drive(mix((pitch(get(broken("rock_falling_03")), 0.7), 0, 0), (low(get(RAW + "brick_scrape.wav", t=1.2), 4500), -5, 0), (throat(get("undead/x/undead-4.ogg"), 0.75), -4, 0.35), (thump(95, 44, 0.5, 0.09), -4, 0.02)), 1.6), 1.5, 0.6, -30))
    glock = get(STRUCK + "Glockenspiel_glock_medium_G5_01.wav")
    jingle = [(pitch(glock, 2 ** (k / 12) * 0.5), -9, 0.13 * i) for i, k in enumerate((4, 3, -3, -9))]
    make("elf", cut(mix((throat(get("creature1/x/alien_03.ogg"), 1.1, 0), -2, 0), *jingle, (choir((165, 175), 1.4, -0.1), -4, 0.3)), 1.7, 0.7, -34, 0.002))
    make("skill", cut(low(mix((ring("Brake_Drum_BrakeDrum2_Susp_v2_rr1_Mid", "", 1.0), 0, 0), (get(METAL + "tools_10.ogg"), -8, 0.03), (pitch(glock, 2 ** (-3 / 12)), -10, 0.06), (thump(150, 75, 0.2, 0.04), -6, 0)), 8000), 0.7, 0.4, -28), -16)


# ---- Bosses ----

def beast(names, rate, amount=2.2):
    """One roar out of several throats, far below what any of them recorded."""
    layers = [(pitch(get(name), rate * r), gain, at) for name, r, gain, at in names]
    x = drive(mix(*layers), amount)
    return low(bell(high(x, 45), 160, 4, 0.7), 5200)


def bosses():
    grow, two = "growls/x/monster.{}.ogg", "creature2/x/roar_0{}.ogg"
    thud = drive(thump(88, 36, 0.9, 0.14, 0.06), 2.4)
    hook = low(get(RAW + "chain_loop.wav", t=1.5), 5500)
    make("butcher", cut(mix((beast(((two.format(5), 1.0, 0, 0), (grow.format(8), 0.9, -3, 0.05), (two.format(4), 0.8, -4, 0.35)), 0.62), 0, 0), (hook, -9, 0.5), (pitch(get(RAW + "metal_hit3.wav"), 0.6), -6, 0.95), (thud, -5, 0)), 2.2, 0.8, -34, 0.003))
    toll = get(STRUCK + "Tubular_Bells_1_chimes_E3_ff_rr2.wav")
    make("krampus", cut(mix((pitch(toll, 0.5), -2, 0), (beast(((grow.format(11), 1.0, 0, 0), (grow.format(8), 0.8, -2, 0.2)), 0.55), 0, 0.25), (low(get(RAW + "chain_grind.wav"), 5000), -9, 0.15), (thud, -7, 0)), 2.6, 1.3, -34, 0.002))
    shake = pitch(get(STRUCK + "Sleigh_Bells_sleighbell1_shake1.wav", t=2.6), 0.62)[: int(2.4 * SR)]
    make("team", cut(drive(mix((gallop(2.0, 0.36, 0.85), 0, 0), (gallop(2.0, 0.31, 0.95), -4, 0.07), (shake * np.linspace(0.4, 1, len(shake)), -9, 0), (beast(((two.format(4), 1.0, 0, 0),), 0.8), -5, 0.9)), 1.4), 2.6, 0.8, -36, 0.002))
    crack = [get(broken(n)) for n in ("glass_breaking_03", "rock_falling_03")]
    make("colossus", cut(mix((beast(((two.format(6), 1.0, 0, 0), (two.format(5), 0.85, -1, 0.25), (grow.format(8), 0.75, -3, 0.1)), 0.55, 4.0), 0, 0.1), (low(pitch(crack[0], 0.6), 6500), 0, 0), (pitch(crack[1], 0.75), 0, 0.2), (thud, -11, 0), (pitch(thud, 0.92), -12, 0.7)), 2.5, 1.0, -34, 0.002))
    low_ones, high_ones = (164.8, 246.9, 329.6), (659.3, 698.5, 987.8)
    make("queen", cut(low(mix((choir(low_ones, 2.8, voices=4), 0, 0), (choir(high_ones, 2.8, 0.03, voices=4, shake=0.02), -3, 0.15), (choir((1318.5,), 2.0, 0.06, shake=0.03), -10, 0.6), (pitch(toll, 1.0), -10, 0)), 6500), 2.9, 1.3, -36, 0.004))
    gong = get(STRUCK + "Gong_1_gong_f.wav", t=4)
    make("down", cut(drive(mix((thud, -8, 0), (beast(((two.format(5), 1.0, 0, 0), (grow.format(8), 0.8, -1, 0)), 0.55, 3.5), 0, 0), (pitch(gong, 0.8), -5, 0.3), (pitch(get(RAW + "metal_hit7.wav"), 0.7), -4, 0.45), (pitch(crack[1], 0.8), -3, 0.5)), 1.5), 2.8, 1.5, -34, 0.002))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for part in (guns, blasts, weather_guns, dead, beds, signals, hands, arms, newcomers, bosses):
        part()
    for name, seconds, size, loud, peak in REPORT:
        print(f"{name:12s} {seconds:5.2f} s {size / 1000:6.1f} kB  loudest {loud:6.1f}  peak before rounding {peak:5.1f}")
    print(f"{len(REPORT)} files, {sum(r[2] for r in REPORT) / 1000:.0f} kB, {sum(r[1] for r in REPORT):.0f} s")


main()
