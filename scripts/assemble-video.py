import json, os, subprocess, sys
OUT = "/tmp/rec"
DUR = [11.92, 8.84, 10.60, 5.88, 5.20, 10.32, 4.72, 5.20, 4.12, 11.24, 6.04, 4.36]
TAIL = float(os.environ.get("TAIL", "1.2"))
scenes = [(d + TAIL) for d in DUR]
TOTAL = sum(scenes)
print("total seconds", round(TOTAL, 2))

# 1. frame list with per-frame durations from capture stamps
meta = json.load(open(f"{OUT}/meta.json"))
st = meta["stamps"]; n = meta["frames"]
files = [f"{OUT}/f{str(i).zfill(5)}.jpg" for i in range(n)]
lines = []
for i in range(n):
    d = (st[i+1] - st[i]) if i + 1 < n else max(0.2, TOTAL - st[-1] + 0.25)
    lines.append(f"file '{files[i]}'\nduration {max(d, 0.02):.3f}")
lines.append(f"file '{files[-1]}'")
open(f"{OUT}/list.txt", "w").write("\n".join(lines) + "\n")

# 2. voice track: each clip placed at its scene start
offsets = []
acc = 0.0
for s in scenes:
    offsets.append(acc); acc += s
inputs = ["-f", "lavfi", "-i", f"anullsrc=r=44100:cl=mono:d={TOTAL:.2f}"]
for k in range(12):
    inputs += ["-i", f"/downloads/touch-vo-s{k+1:02d}.wav"]
filt = []
for k in range(12):
    ms = int(round(offsets[k] * 1000))
    filt.append(f"[{k+1}:a]aresample=44100,adelay={ms}:all=1,volume=1.0[a{k}]")
mix = "".join(f"[a{k}]" for k in range(12))
filt.append(f"[0:a]{mix}amix=inputs=13:normalize=0:dropout_transition=0[voice]")
subprocess.run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filt), "-map", "[voice]",
                "-t", f"{TOTAL:.2f}", "/tmp/voice.wav"], check=True, capture_output=True)
print("voice ok")

# 3. music bed: soft pad from four sines, low level
L = TOTAL + 1
sines = []
for f in (196.0, 246.94, 293.66, 392.0):
    sines += ["-f", "lavfi", "-i", f"sine=frequency={f}:duration={L:.2f}"]
subprocess.run(["ffmpeg", "-y", *sines, "-filter_complex",
                "[0:a][1:a][2:a][3:a]amix=inputs=4:normalize=1,volume=1.6,lowpass=f=1100,"
                "tremolo=f=0.5:d=0.35,afade=t=in:d=2,afade=t=out:st=%.2f:d=2[a]" % (TOTAL - 2.2),
                "-map", "[a]", "-t", f"{TOTAL:.2f}", "/tmp/music.wav"], check=True, capture_output=True)
print("music ok")

# 4. duck music under voice and mix
subprocess.run(["ffmpeg", "-y", "-i", "/tmp/music.wav", "-i", "/tmp/voice.wav", "-filter_complex",
                "[1:a]asplit=2[v1][v2];[0:a][v2]sidechaincompress=threshold=0.02:ratio=12:attack=15:release=450[duck];"
                "[duck][v1]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11[a]",
                "-map", "[a]", "/tmp/mix.wav"], check=True, capture_output=True)
print("mix ok")

# 5. video
subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt",
                "-i", "/tmp/mix.wav",
                "-vf", "fps=30,scale=-2:1920,pad=1080:1920:(ow-iw)/2:0:color=#120E1D,setsar=1",
                "-c:v", "libx264", "-preset", "ultrafast", "-crf", "22", "-threads", "2", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart",
                "/tmp/touch-demo.mp4"], check=True, capture_output=True)
print("video ok")
print(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size", "-of", "default=nw=1", "/tmp/touch-demo.mp4"], capture_output=True, text=True).stdout)
