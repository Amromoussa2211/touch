import json, subprocess, sys, os
frames = json.load(open('/tmp/touch-frames3.json'))
parts = json.load(open('/tmp/touch-parts.json'))
base = max(1, frames[-1]['at'] - frames[0]['at'])
lines = []
for i, f in enumerate(frames):
    nxt = frames[i+1]['at'] if i+1 < len(frames) else f['at'] + (frames[-1]['at']-frames[-2]['at'] if len(frames)>1 else 1000)
    dur = max(0.04, (nxt - f['at'])/1000.0)
    lines.append(f"file '{f['file']}'")
    lines.append(f"duration {dur:.3f}")
lines.append(f"file '{frames[-1]['file']}'")
open('/tmp/concat.txt','w').write("\n".join(lines)+"\n")
out = 'video/touch-demo-v3.mp4'
subprocess.run(['ffmpeg','-y','-f','concat','-safe','0','-i','/tmp/concat.txt',
  '-vf','fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#200F17',
  '-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart', out], check=True)
vlen = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',out],capture_output=True,text=True).stdout.strip())
k = vlen/base
print(f"video {vlen:.1f}s  base {base/1000:.1f}s  k={k:.4f}")
for p in parts:
    print(f"{p['n']:>2}. {p['name']}  {(p['to']-p['from'])/1000*k:.1f}s")
