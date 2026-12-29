"""Cutting, shaping, layering, measuring and encoding for the game's sounds. Everything is float at 48 kHz."""
import pathlib
import subprocess

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, tf2sos

SR = 48000
RNG = np.random.default_rng(1224)


def read(path, channel=None, ss=0.0, t=None, channels=1):
    """A file as mono, as one of its channels, or as stereo with channels=2."""
    two = channel is not None or channels == 2
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-ss", str(ss), "-i", str(path)] + (["-t", str(t)] if t else [])
    raw = subprocess.run(cmd + ["-vn", "-ac", "2" if two else "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, "<f4").astype(np.float64)
    if not two:
        return x
    x = x.reshape(-1, 2)
    return x if channel is None else x[:, channel].copy()


def db(v):
    return 10 ** (v / 20)


def _pass(x, kind, hertz, order):
    return sosfilt(butter(order, hertz, kind, fs=SR, output="sos"), x, axis=0)


def high(x, hertz, order=2):
    return _pass(x, "high", hertz, order)


def low(x, hertz, order=2):
    return _pass(x, "low", hertz, order)


def bell(x, hertz, gain_db, q=1.0):
    """One band of a parametric equaliser (RBJ)."""
    a, w = 10 ** (gain_db / 40), 2 * np.pi * hertz / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    c = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return sosfilt(tf2sos(b, c), x, axis=0)


def onset(x, level=-24):
    """The first sample within `level` dB of the peak."""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    return int(np.flatnonzero(m > m.max() * db(level))[0])


def cut(x, length, fade=0.1, level=-24, pre=0.001, curve=1.0):
    """From just before the first sound, `length` seconds long, faded out over the last `fade`."""
    x = x[max(0, onset(x, level) - int(pre * SR)):][: int(length * SR)].copy()
    n, m = min(int(pre * SR) + 1, len(x)), min(int(fade * SR), len(x))
    shape = (lambda e: e) if x.ndim == 1 else (lambda e: e[:, None])
    x[:n] *= shape(np.linspace(0, 1, n))
    x[-m:] *= shape((0.5 + 0.5 * np.cos(np.linspace(0, np.pi, m))) ** curve)
    return x


def pitch(x, ratio):
    """Faster and higher above 1, slower and lower below."""
    up, down = 200, max(1, round(200 * ratio))
    return resample_poly(x, up, down, axis=0)


def drive(x, amount):
    peak = np.abs(x).max() + 1e-12
    return np.tanh(x / peak * amount) / np.tanh(amount) * peak


def norm(x, peak=1.0):
    return x / (np.abs(x).max() + 1e-12) * peak


def fall(seconds, half):
    """An envelope that halves every `half` seconds."""
    return 0.5 ** (np.arange(int(seconds * SR)) / SR / half)


def thump(start, end, seconds, half, bend=0.05, click=0.0):
    """The low end of a blast: a sine that drops from `start` to `end` hertz."""
    t = np.arange(int(seconds * SR)) / SR
    f = end + (start - end) * np.exp(-t / bend)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * fall(seconds, half)[: len(t)]
    n = int(0.002 * SR)
    x[:n] *= np.linspace(click, 1, n)
    m = min(int(0.08 * SR), len(x))
    x[-m:] *= np.linspace(1, 0, m)
    return x


def hiss(seconds, half, lo, hi):
    x = RNG.standard_normal(int(seconds * SR)) * fall(seconds, half)[: int(seconds * SR)]
    return norm(low(high(x, lo), hi))


def mix(*layers, seconds=None):
    """Layers of (sound, gain in dB, start in seconds), each brought to a peak of 1 first."""
    end = max(int(at * SR) + len(x) for x, _, at in layers)
    out = np.zeros((end,) + layers[0][0].shape[1:])
    for x, gain, at in layers:
        i = int(at * SR)
        out[i: i + len(x)] += norm(x) * db(gain)
    return out if seconds is None else cut(out, seconds, min(0.3, seconds / 3), -60)


def k_weight(x):
    """The filter of ITU-R BS.1770 at 48 kHz."""
    a = sosfilt(tf2sos([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]), x, axis=0)
    return sosfilt(tf2sos([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]), a, axis=0)


def loudest(x, window=0.1):
    """The loudest `window` seconds, in LUFS."""
    y = k_weight(np.concatenate([x, np.zeros((int(window * SR),) + x.shape[1:])])) ** 2
    y = y if y.ndim == 1 else y.sum(1)
    n = int(window * SR)
    c = np.concatenate([[0], np.cumsum(y)])
    return -0.691 + 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)


def tame(x, ceiling=-1.5):
    """Rounds off peaks above the ceiling instead of cutting them."""
    top, knee = db(ceiling), db(ceiling) * 0.6
    m = np.abs(x)
    return np.where(m > knee, np.sign(x) * (knee + (top - knee) * np.tanh((m - knee) / (top - knee))), x)


def encode(x, path, kbps, rate=44100, quality=2):
    path = pathlib.Path(path)
    ch = 1 if x.ndim == 1 else x.shape[1]
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-", "-map_metadata", "-1", "-ar", str(rate),
           "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-compression_level", str(quality), "-joint_stereo", "1", "-id3v2_version", "0", "-write_xing", "0", str(path)]
    subprocess.run(cmd, input=x.astype("<f4").tobytes(), check=True)
    return path.stat().st_size


def save(x, path, loud=-14.0, kbps=64, rate=44100):
    """Brings the loudest 100 ms to `loud`, rounds the peaks and encodes. Files come out equally loud, so gains in the mix mean something."""
    x = x * db(loud - loudest(x))
    y = tame(x)
    size = encode(y, path, kbps, rate)
    return size, loudest(y), 20 * np.log10(np.abs(x).max())
