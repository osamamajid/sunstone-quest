"""Original war score for Sunstone Quest. Writes MIDI, plays it with the FluidR3 GM soundfont (MIT licence)
and saves seamless loops. Every war theme has two stems that play in sync: 'march' and 'battle'.
Needs: fluidsynth, fluid-soundfont-gm, ffmpeg, mido, numpy.   python3 build.py <out dir>"""
import sys, subprocess, random, numpy as np, mido
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR = 44100; TPB = 480; S16 = TPB // 4
STR, TREM, CELLO, BASS, TIMP, CHOIR, TRUMPET, TROMB, HORN, BRASS, TAIKO, BELL, PIZZ = 48, 44, 42, 43, 47, 52, 56, 57, 60, 61, 116, 14, 45

class Score:
    def __init__(s, seed): s.ev = []; s.ch = {}; s.r = random.Random(seed)
    def inst(s, name, prog, vol=100, pan=64, rev=60):
        c = len(s.ch); c += c >= 9; s.ch[name] = c
        s.ev += [(0, 0, mido.Message('program_change', channel=c, program=prog)), (0, 0, mido.Message('control_change', channel=c, control=7, value=vol)), (0, 0, mido.Message('control_change', channel=c, control=10, value=pan)), (0, 0, mido.Message('control_change', channel=c, control=91, value=rev))]
    def n(s, name, step, note, length, vel):  # step/length in sixteenths; slight human timing and force
        c = 9 if name == 'kit' else s.ch[name]; t = int(step * S16 + s.r.uniform(-5, 5)); v = max(1, min(127, int(vel + s.r.uniform(-5, 5))))
        s.ev += [(max(0, t), 1, mido.Message('note_on', channel=c, note=note, velocity=v)), (max(1, t + int(length * S16)), 0, mido.Message('note_off', channel=c, note=note))]
    def save(s, path, bpm, steps):
        m = mido.MidiFile(ticks_per_beat=TPB); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm))); now = 0
        for t, _, x in sorted(s.ev, key=lambda e: (e[0], e[1])): tr.append(x.copy(time=t - now)); now = t
        tr.append(mido.MetaMessage('end_of_track', time=int(steps * S16 + TPB * 8 - now) if steps * S16 + TPB * 8 > now else 1)); m.save(path)

def render(sc, name, bpm, steps):
    """play the piece three times and keep the middle pass, so reverb tails wrap around and the loop is seamless"""
    two = Score(0); two.ev = [e for e in sc.ev if e[0] == 0 and e[2].type in ('program_change', 'control_change')]; body = [e for e in sc.ev if e not in two.ev]
    for k in (0, 1, 2): two.ev += [(t + k * steps * S16, o, m) for t, o, m in body]
    two.save(f'/tmp/{name}.mid', bpm, steps * 3)
    subprocess.run(['fluidsynth', '-ni', '-g', '0.45', '-r', str(SR), '-R', '1', '-C', '0', '-o', 'synth.reverb.room-size=0.72', '-o', 'synth.reverb.level=0.55', '-F', f'/tmp/{name}.wav', '-T', 'wav', SF, f'/tmp/{name}.mid'], check=True, capture_output=True)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'/tmp/{name}.wav', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    a = np.frombuffer(raw, np.float32).reshape(-1, 2); L = round(steps / 4 * 60 / bpm * SR); off = int(0.03 * SR); return a[L - off:2 * L - off].copy()  # cut just before the downbeat

# themes: tonic (MIDI, around D3), four-bar progressions as (root offset, minor?), and an original melody in scale degrees
THEMES = {
    'jungle': dict(key=50, bpm=126, prog=[(0, 1), (-4, 0), (3, 0), (-2, 0)] * 2 + [(5, 1), (0, 1), (-4, 0), (-5, 0)],
        tune=[(0, 0, 6), (6, 3, 2), (8, 7, 6), (14, 5, 2), (16, 3, 4), (20, 2, 2), (22, 3, 2), (24, 0, 8), (32, 7, 6), (38, 8, 2), (40, 10, 6), (46, 7, 2), (48, 5, 4), (52, 7, 2), (54, 5, 2), (56, 2, 8)]),
    'volcano': dict(key=48, bpm=132, prog=[(0, 1), (1, 0), (0, 1), (-2, 1)] * 2 + [(-4, 0), (-2, 1), (1, 0), (0, 1)],
        tune=[(0, 0, 3), (3, 0, 3), (6, 1, 2), (8, 3, 8), (16, 5, 3), (19, 3, 3), (22, 1, 2), (24, 1, 8), (32, 7, 3), (35, 7, 3), (38, 8, 2), (40, 7, 4), (44, 3, 4), (48, 5, 4), (52, 3, 2), (54, 1, 2), (56, 0, 8)]),
    'frost': dict(key=52, bpm=120, prog=[(0, 1), (5, 1), (-4, 0), (-5, 0)] * 2 + [(3, 0), (-2, 0), (-4, 0), (-5, 0)],
        tune=[(0, 7, 8), (8, 3, 4), (12, 2, 4), (16, 0, 6), (22, 2, 2), (24, 5, 8), (32, 8, 6), (38, 7, 2), (40, 3, 4), (44, 5, 4), (48, 7, 6), (54, 5, 2), (56, 2, 8)]),
}
def chord(k, c): r = k + c[0]; return [r, r + (3 if c[1] else 4), r + 7]
def fold(n, lo, hi):
    while n < lo: n += 12
    while n > hi: n -= 12
    return n

def march(th, seed):
    s = Score(seed); K = th['key']; steps = 12 * 16
    s.inst('str', STR, 112, 44); s.inst('cel', CELLO, 105, 84); s.inst('choir', CHOIR, 96, 64, 90); s.inst('horn', HORN, 118, 40, 80); s.inst('tbn', TROMB, 96, 88, 70); s.inst('taiko', TAIKO, 120, 64, 70); s.inst('timp', TIMP, 104, 72, 70); s.inst('bass', BASS, 96, 64)
    for b, c in enumerate(th['prog']):
        o = b * 16; ch = chord(K, c); hi = [fold(x, 57, 69) for x in ch]
        for x in hi: s.n('choir', o, x, 15.5, 74)
        s.n('bass', o, fold(ch[0], 33, 45), 7.5, 96); s.n('bass', o + 8, fold(ch[0], 33, 45), 7.5, 88)
        pat = [0, 0, 2, 0, 1, 0, 2, 0]  # driving string ostinato, accents on the beat
        for i in range(16):
            x = fold(ch[pat[i // 2 % 8]], 50, 62) + (12 if i % 8 == 6 else 0); s.n('cel' if i % 2 else 'str', o + i, x, 0.75, 104 if i % 4 == 0 else 80 if i % 2 == 0 else 62)
            if i % 2 == 0: s.n('str', o + i, x + 12, 0.75, 92 if i % 4 == 0 else 70)
        for i, v in ((0, 122), (6, 88), (8, 108), (11, 74), (14, 92)): s.n('taiko', o + i, 48 if v > 100 else 55, 2, v)
        s.n('timp', o, fold(ch[0], 41, 52), 3, 104)
        if b % 4 == 3:
            for i in range(8): s.n('timp', o + 8 + i, fold(ch[0], 41, 52), 1, 50 + i * 9)
    for rep, start in ((0, 0), (1, 64)):  # the horn call, then answered with trombones below
        for st, d, ln in th['tune']:
            s.n('horn', start + st, K + 12 + d, ln * 0.94, 108)
            if rep: s.n('tbn', start + st, K + d, ln * 0.94, 92); s.n('str', start + st, K + 24 + d, ln * 0.94, 76)
    for b in range(8, 12):  # bridge: long rising brass
        ch = chord(K, th['prog'][b]); s.n('horn', b * 16, fold(ch[2], 60, 72), 15, 104); s.n('horn', b * 16, fold(ch[1], 60, 72), 15, 92); s.n('tbn', b * 16, fold(ch[0], 48, 60), 15, 94)
    return s, steps

def battle(th, seed):
    s = Score(seed); K = th['key']; steps = 12 * 16
    s.inst('brass', BRASS, 108, 58, 60); s.inst('tpt', TRUMPET, 104, 78, 80); s.inst('taiko', TAIKO, 127, 50, 60); s.inst('taiko2', TAIKO, 112, 84, 60); s.inst('trem', TREM, 100, 64, 70); s.inst('tbn', TROMB, 108, 40, 60)
    s.ev += [(0, 0, mido.Message('program_change', channel=9, program=48)), (0, 0, mido.Message('control_change', channel=9, control=7, value=112)), (0, 0, mido.Message('control_change', channel=9, control=91, value=55))]
    for b, c in enumerate(th['prog']):
        o = b * 16; ch = chord(K, c)
        for i in range(16):  # galloping drums
            if i % 4 != 1: s.n('taiko', o + i, 52 if i % 4 == 0 else 60, 1, 118 if i % 4 == 0 else 86)
            if i % 4 in (2, 3): s.n('taiko2', o + i, 64, 1, 78)
            s.n('kit', o + i, 38, 0.5, {0: 58, 1: 34, 2: 52, 3: 46}[i % 4] + (44 if i in (4, 12) else 0))  # snare march
        for i in (0, 8, 10): s.n('kit', o + i, 36, 1, 108)
        for i, ln in ((0, 1.4), (3, 1.2), (6, 1.4), (10, 1.2), (12, 2.6)):  # stabs
            for x in ch: s.n('brass', o + i, fold(x, 55, 68), ln, 114 if i in (0, 12) else 98)
            s.n('tbn', o + i, fold(ch[0], 40, 52), ln, 112)
        for x in ch: s.n('trem', o, fold(x, 69, 81), 15.5, 78)
        if b % 4 == 0: s.n('kit', o, 49, 8, 112)
        if b % 4 == 3:
            for i in range(8): s.n('kit', o + 8 + i, 38, 0.5, 60 + i * 8); s.n('taiko2', o + 8 + i, 55 - i, 1, 80 + i * 5)
    for start in (0, 64):
        for st, d, ln in th['tune']: s.n('tpt', start + st, K + 24 + d, ln * 0.9, 100)
    for b in range(8, 12):
        ch = chord(K, th['prog'][b])
        for i, x in enumerate((ch[0], ch[1], ch[2], ch[0] + 12)): s.n('tpt', b * 16 + i * 4, fold(x, 66, 81), 3.6, 104)
    return s, steps

def calm():
    s = Score(9); K = 50; steps = 16 * 16; prog = [(0, 1), (-4, 0), (3, 0), (-2, 0), (0, 1), (5, 1), (-4, 0), (-5, 0)] * 2
    s.inst('str', STR, 92, 64, 90); s.inst('choir', CHOIR, 84, 64, 100); s.inst('horn', HORN, 104, 44, 95); s.inst('pizz', PIZZ, 100, 84, 70); s.inst('taiko', TAIKO, 96, 64, 80); s.inst('cel', CELLO, 100, 60, 70); s.inst('bell', BELL, 70, 90, 100)
    for b, c in enumerate(prog):
        o = b * 16; ch = chord(K, c)
        for x in ch: s.n('str', o, fold(x, 57, 70), 15.8, 62)
        if b >= 8:
            for x in ch: s.n('choir', o, fold(x, 60, 72), 15.8, 66)
        s.n('cel', o, fold(ch[0], 38, 50), 15, 84)
        for i in range(8): s.n('pizz', o + i * 2, fold(ch[[0, 2, 1, 2][i % 4]], 62, 76), 1, 78 if i % 4 == 0 else 60)
        for i, v in ((0, 88), (10, 58), (12, 66)): s.n('taiko', o + i, 50, 2, v)
        if b % 4 == 0: s.n('bell', o, K + 24, 12, 60)
    for start, inst in ((0, 'horn'), (128, 'horn')):
        for st, d, ln in THEMES['jungle']['tune']: s.n(inst, start + st * 2, K + 12 + d, ln * 2 * 0.96, 88)
    return s, steps, 96

def finish(a, path, rms_db, ref=None):
    """gentle tone shaping, loudness, soft limiting, then an mp3 padded with its own loop on both sides"""
    F = np.fft.rfft(a, axis=0); f = np.fft.rfftfreq(len(a), 1 / SR)[:, None]  # circular, so the seam stays clean
    g = 1 / np.sqrt(1 + (45 / np.maximum(f, 1)) ** 6) * (1 - 0.35 * np.exp(-(np.log2(np.maximum(f, 1) / 110)) ** 2)) * (1 + 0.45 * np.exp(-(np.log2(np.maximum(f, 1) / 1400) / 1.3) ** 2)) * (1 + 0.3 * (f > 3000))
    a = np.fft.irfft(F * g, len(a), axis=0); k = 10 ** (rms_db / 20) / a.std(); a = a * k; a = np.tanh(a * 1.05) / np.tanh(1.05); a *= min(1, 0.93 / np.abs(a).max())
    p = int(0.25 * SR); x = np.concatenate([a[-p:], a, a[:p]]).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', path], input=x.tobytes(), check=True); return a

if __name__ == '__main__':
    out = sys.argv[1]; info = {}
    for i, (k, th) in enumerate(THEMES.items()):
        for part, fn, db in (('march', march, -17), ('battle', battle, -16)):
            s, st = fn(th, i * 7 + 1); a = finish(render(s, f'{k}-{part}', th['bpm'], st), f'{out}/{k}-{part}.mp3', db); info[f'{k}-{part}'] = round(st / 4 * 60 / th['bpm'], 6)
            np.save(f'/tmp/{k}-{part}.npy', a)
    s, st, bpm = calm(); np.save('/tmp/calm.npy', finish(render(s, 'calm', bpm, st), f'{out}/calm.mp3', -20)); info['calm'] = st / 4 * 60 / bpm
    print(info)
