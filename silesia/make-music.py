import numpy as np, sys, subprocess
from scipy.io import wavfile
from scipy.signal import lfilter, butter
SR = 44100
def make(name, bpm, chords, roots, dur=62.0, seed=7, bright=1400, arp_gain=0.10, clap=0.13, lead=False, swing=0.0, kick_all=True, soft=False):
    rng = np.random.default_rng(seed)
    BEAT = 60 / bpm; BAR = 4 * BEAT; N = int(SR * dur); L = np.zeros(N); R = np.zeros(N); kick_env = np.ones(N)
    midi = lambda m: 440 * 2 ** ((m - 69) / 12)
    def add(buf, start, sig, gain=1.0):
        i = int(start * SR); j = min(N, i + len(sig))
        if i < N and j > i: buf[i:j] += sig[:j - i] * gain
    def env(n, a=0.005, d=0.1, s=0.6, r=0.1):
        t = np.arange(n) / SR; hold = n / SR - r
        e = np.where(t < a, t / a, np.where(t < a + d, 1 - (1 - s) * (t - a) / d, s))
        return np.where(t > hold, e * np.clip(1 - (t - hold) / r, 0, 1), e)
    lp = lambda x, fc: lfilter(*butter(2, fc / (SR / 2)), x)
    hp = lambda x, fc: lfilter(*butter(2, fc / (SR / 2), 'high'), x)
    def saw(f, n, det=0.004):
        t = np.arange(n) / SR; return sum((2 * ((t * f * (1 + d)) % 1) - 1) for d in (-det, 0, det)) / 3
    bars = int(dur / BAR) + 1
    for b in range(bars):
        t0 = b * BAR; ch = chords[b % len(chords)]; root = roots[b % len(roots)]; full = b >= 2; drums = b >= 1
        n = int(BAR * SR); pad = sum(saw(midi(m), n) for m in ch) / len(ch)
        pad = lp(pad, bright if full else bright * .65) * env(n, 0.08, 0.2, 0.8, 0.15); add(L, t0, pad, 0.15); add(R, t0, pad, 0.15)
        seq = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 12, ch[-1] + 12]
        for k in range(16 if not soft else 8):
            step = BEAT / 4 if not soft else BEAT / 2
            m = seq[k % 8]; nn = int(0.25 * SR); tt = np.arange(nn) / SR
            s = (np.sign(np.sin(2 * np.pi * midi(m) * tt)) * (0.5 if not soft else 0.15) + np.sin(2 * np.pi * midi(m) * tt)) * np.exp(-tt * (18 if not soft else 9))
            s = lp(s, 3200 if not soft else 2200); pan = 0.5 + 0.35 * np.sin(k * 1.3); off = swing * step if k % 2 else 0
            add(L, t0 + k * step + off, s, arp_gain * (1 - pan) * 1.2); add(R, t0 + k * step + off, s, arp_gain * pan * 1.2)
        if lead and full and b % 4 in (2, 3):
            mel = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12]
            for k, m in enumerate(mel):
                nn = int(BEAT * SR * .95); s = lp(saw(midi(m + 12), nn, 0.006), 2600) * env(nn, 0.01, 0.1, 0.6, 0.08)
                add(L, t0 + k * BEAT, s, 0.06); add(R, t0 + k * BEAT, s, 0.06)
        if drums:
            for k in range(8):
                m = root + (12 if k % 2 else 0); nn = int(BEAT / 2 * SR * .9)
                s = lp(saw(midi(m), nn, 0), 600) * env(nn, 0.004, 0.08, 0.7, 0.03); add(L, t0 + k * BEAT / 2, s, 0.22); add(R, t0 + k * BEAT / 2, s, 0.22)
            for k in range(4):
                tb = t0 + k * BEAT
                if (full and kick_all) or k % 2 == 0:
                    nn = int(0.35 * SR); tt = np.arange(nn) / SR; f = 50 + 110 * np.exp(-tt * 30)
                    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9); add(L, tb, s, 0.6 if not soft else .5); add(R, tb, s, 0.6 if not soft else .5)
                    i = int(tb * SR); m2 = min(N, i + int(0.25 * SR)); tt2 = np.arange(m2 - i) / SR
                    kick_env[i:m2] = np.minimum(kick_env[i:m2], 0.35 + 0.65 * np.clip(tt2 / 0.22, 0, 1))
                if k % 2 == 1:
                    nn = int(0.2 * SR); tt = np.arange(nn) / SR
                    s = hp(rng.standard_normal(nn), 900 if not soft else 1500) * (np.exp(-tt * 25) + 0.5 * (tt > 0.012) * np.exp(-np.clip(tt - 0.012, 0, None) * 30))
                    add(L, tb, s, clap); add(R, tb + 0.004, s, clap)
                for h in range(2):
                    nn = int(0.06 * SR); tt = np.arange(nn) / SR; s = hp(rng.standard_normal(nn), 7000) * np.exp(-tt * 70)
                    off = (swing * BEAT / 2) if h else 0
                    add(L, tb + h * BEAT / 2 + off, s, (0.05 if h == 0 else 0.08) * .8); add(R, tb + h * BEAT / 2 + off, s, 0.05 if h == 0 else 0.08)
        if b % 8 == 2:
            nn = int(1.8 * SR); tt = np.arange(nn) / SR; cr = hp(rng.standard_normal(nn), 4000) * np.exp(-tt * 2.2)
            add(L, t0, cr, 0.07); add(R, t0, cr, 0.07)
    nn = int(BAR * SR); tt = np.arange(nn) / SR; rs = hp(rng.standard_normal(nn), 2000) * (tt / tt[-1]) ** 2
    add(L, BAR, rs, 0.06); add(R, BAR, rs, 0.06)
    L *= 0.75 + 0.25 * kick_env; R *= 0.75 + 0.25 * kick_env
    fi = int(0.05 * SR); L[:fi] *= np.linspace(0, 1, fi); R[:fi] *= np.linspace(0, 1, fi)
    mix = np.stack([L, R], 1); mix = np.tanh(mix * 1.2) / 1.2; mix /= np.max(np.abs(mix)) / 0.89
    wavfile.write(f'{name}.wav', SR, (mix * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{name}.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', f'{name}.mp3'], check=True)
    print(name, 'ok')
make('aero', 120, [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], [36, 43, 45, 41])
make('chill', 88, [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], [41, 40, 38, 36], seed=11, bright=1000, arp_gain=0.09, clap=0.07, swing=0.18, kick_all=False, soft=True)
make('hype', 140, [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], [45, 41, 36, 43], seed=3, bright=2000, arp_gain=0.11, clap=0.15, lead=True)
