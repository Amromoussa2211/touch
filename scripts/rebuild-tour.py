import json, os, subprocess

frames = json.load(open("/tmp/touch-frames3.json"))
t0 = frames[0]["at"]
total_ms = frames[-1]["at"] - t0
seq = "/tmp/tour-seq"
os.makedirs(seq, exist_ok=True)
for f in os.listdir(seq):
    os.remove(os.path.join(seq, f))

n = int(round(total_ms / 1000 * 30))
pick = 0
for i in range(n):
    t = t0 + (i * 1000) / 30
    while pick + 1 < len(frames) and frames[pick + 1]["at"] <= t:
        pick += 1
    os.symlink(os.path.abspath(frames[pick]["file"]), os.path.join(seq, "f%06d.jpg" % i))

print("frames out:", n, "wall seconds:", round(total_ms / 1000, 1))
subprocess.run([
    "ffmpeg", "-y", "-v", "error", "-framerate", "30", "-i", seq + "/f%06d.jpg",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-an", "-movflags", "+faststart",
    "/downloads/touch-tour-v10-silent.mp4",
], check=True)
d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                    "/downloads/touch-tour-v10-silent.mp4"], capture_output=True, text=True).stdout.strip()
print("final duration:", d)
