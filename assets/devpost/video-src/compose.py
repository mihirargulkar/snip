import json, subprocess, sys
V='/private/tmp/claude-501/-Users-mihirargulkar-Documents-PROJECTS-snip-daily/a253c68a-790e-4fee-872f-27f03f6bd417/scratchpad/video'
import os
# HERO=…/0-hero-dark.png for the dark-mode cut (record.mjs with SCHEME=dark)
HERO=os.environ.get('HERO','/Users/mihirargulkar/Documents/PROJECTS/snip-daily/snip/assets/devpost/0-hero.png')
OUT=sys.argv[1]
run=lambda c: subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*c],check=True)
b=json.load(open(V+'/beats-rel.json'))
S = b['open'] + 0.03  # start as the tutorial closes: the opening fold plays in full view
HOLD, F = 0.0, 0.22
CUT = b['end'] - 0.6  # end mid-gallery-scroll: still moving as it fades to the closing card
END=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',V+'/play.mp4']).strip())
D=round(min(END, CUT)-S+HOLD,3)
cuts=[0,b['draw']-S,b['keep']-S,b['unfold']-S,b['lock']-S,b['make']-S,b['gallery']-S,D]

# 1. gameplay: phone (rounded, shadowed) on the mat, wordmark, captions fading on each beat
inputs=['-f','lavfi','-i',f'color=c=0x1d7a5a:s=1920x1080:r=60:d={D}','-ss',str(S),'-i',V+'/play.mp4']
for f in ['mask','shadow','mark']+[f'c{i}' for i in range(1,8)]: inputs+=['-loop','1','-t',str(D),'-i',f'{V}/art/{f}.png']
g=[f"[1:v]scale=444:960:flags=lanczos,format=yuva420p,setsar=1[pv]",
   "[2:v]format=gray,scale=444:960[mk]","[pv][mk]alphamerge[ph]",
   "[0:v][3:v]overlay=1130:0[s1]","[s1][ph]overlay=1190:60[s2]","[s2][4:v]overlay=170:96[s3]"]
last='s3'
for i in range(7):
    a,e=cuts[i],cuts[i+1]
    parts=["format=rgba"]
    if i>0: parts.append(f"fade=t=in:st={a:.3f}:d={F}:alpha=1")
    if i<6: parts.append(f"fade=t=out:st={e-F:.3f}:d={F}:alpha=1")
    g.append(f"[{5+i}:v]{','.join(parts)}[c{i}]")
    g.append(f"[{last}][c{i}]overlay=170:420:enable='between(t,{max(a-F,0):.3f},{e:.3f})'[o{i}]"); last=f"o{i}"
g.append(f"[{last}]format=yuv420p[out]")
run([*inputs,'-filter_complex',';'.join(g),'-map','[out]','-t',str(D),'-r','60','-c:v','libx264','-crf','17','-preset','medium',V+'/main.mp4'])

# 2. intro: the hero on the same green; 3. outro card
run(['-f','lavfi','-i','color=c=0x1d7a5a:s=1920x1080:r=60:d=3.2','-loop','1','-t','3.2','-i',HERO,'-filter_complex','[1:v]scale=1620:1080:flags=lanczos[h];[0:v][h]overlay=150:0,format=yuv420p[o]','-map','[o]','-r','60','-c:v','libx264','-crf','17',V+'/intro.mp4'])
run(['-loop','1','-t','3.4','-i',V+'/art/outro.png','-vf','format=yuv420p,fps=60','-c:v','libx264','-crf','17',V+'/outro.mp4'])

# 4. join with short crossfades
X=0.5
run(['-i',V+'/intro.mp4','-i',V+'/main.mp4','-i',V+'/outro.mp4','-filter_complex',
     f"[0:v][1:v]xfade=transition=fade:duration={X}:offset={3.2-X}[a];[a][2:v]xfade=transition=fade:duration={X}:offset={3.2-X+D-X}[v]",
     '-map','[v]','-r','60','-c:v','libx264','-crf','18','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',OUT])
print('done', OUT)
