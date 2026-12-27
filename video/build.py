"""Writes index.html (the Hyperframes composition) and wayward-demo.srt."""
import json
box = json.load(open("boxes.json"))
# Turn on once node video/hedra.mjs has replaced the stand-in clip that margaret.py makes.
HEDRA = False
# id, source, start on the timeline, start in the file, end in the file, caption
V = [
 ("n1","n1",0.6,0,5.6,"At reception, go east. Take the stairs to level two.\nContinue to the junction, and follow signs for Oncology."),
 ("n2","n2",7.0,0,1.9,"Easy. If you already know the way."),
 ("n3a","n3",9.5,0,1.69,"This is Margaret. It's her first visit."),
 ("n3b","n3",12.3,1.69,5.66,"Her letter says Oncology, but the sign says Cancer Centre.\nSo she stops."),
 ("n4a","n4",25.9,0,3.7,"I built Wayward to catch that before a real person gets lost."),
 ("n4b","n4",30.0,3.82,8.73,"You give it your directions, and three simulated visitors\nfollow them, word for word."),
 ("n5","n5",35.6,0,6.45,"Sofia has been here before, so she makes it. Margaret gets lost\nat the junction. And Daniel uses a wheelchair, so the stairs stop him."),
 ("n6a","n6",42.8,0,4.27,"Wayward points to the exact line that failed,\nand suggests a fix it has already tested."),
 ("n6b","n6",47.7,4.3,6.36,"Apply it, and all three arrive."),
 ("n7a","n7",52.3,0,2.28,"But buildings change. If the east lift breaks,"),
 ("n7b","n7",54.9,2.3,4.2,"those same directions fail everyone."),
 ("n7c","n7",57.9,4.22,6.4,"Reroute them west, and everyone gets there again."),
 ("n14","n14",63.9,0,7.6,"So why does this matter? Because one room can have three names.\nThe doctor says X-ray. The letter says Radiology.\nAnd the sign says Diagnostic Imaging."),
 ("n15","n15",72.4,0,7.85,"And getting lost is expensive. One estimate put the cost\nat a single hospital at $220,000 a year.\nMove the sliders, and see what it costs yours."),
 ("n16","n16",83.6,0,4.7,"Every department gets the same test.\nThe dots show who arrives, and one click fixes all five."),
 ("n17a","n17",89.9,0,2.5,"Change any word, and it's tested again, instantly."),
 ("n17b","n17",92.6,2.6,5.8,"Step into Margaret's view,\nand see the sign exactly as she does."),
 ("n8","n8",96.4,0,6.31,"You can start from a recording, too. AssemblyAI times every word,\nso you can click one, and hear exactly what was said."),
 ("n18","n18",105.4,0,5.8,"Paste in every letter you send, or open a spreadsheet.\nWayward finds the ones that fail, and fixes them together."),
 ("n19","n19",112.5,0,3.7,"Then print them for patients, in large type,\nwith a map, in four languages."),
 ("n20","n20",116.7,0,1.85,"Next, put a code at every turn."),
 ("n11","n11",119.3,0,5.85,"And when someone real still gets lost, they scan a code on the wall.\nTwo taps, and a pin lands on your model, live."),
 ("n21","n21",127.6,0,6.2,"And it's not just our hospital. Bring your own floor plan,\ndraw the stops on top, and the same three visitors will test your building."),
 ("n22","n22",137.2,0,5.2,"When the directions work, your team signs off.\nOne person approves, and everyone else sees it live."),
 ("n9","n9",143.5,0,8.87,"Convex runs the simulation, syncs every test live, and hosts the site.\nWorkOS signs in the review team. And Sentry reports errors,\nwith people's words stripped out."),
 *([] if HEDRA else [("n13","n13",152.7,0.15,2.65,"Next up, Hedra brings Margaret to life on camera.")]),
 ("n10","n10",155.9,0,5.66,"The people who write directions already know the way.\nWayward shows you where they fail, for everyone who doesn't."),
]
END = 163.8
caps = [(s, s+e-m, t) for _,_,s,m,e,t in V] + [(16.9, 25.2, "Margaret: My letter says Oncology. The sign says Cancer Centre.\nAm I in the right place?")]
ts = lambda x: "%02d:%02d:%02d,%03d" % (x//3600, x%3600//60, x%60, round(x%1*1000)%1000)
open("wayward-demo.srt","w",encoding="utf8",newline="\n").write("\n".join(f"{i}\n{ts(a)} --> {ts(b)}\n{t}\n" for i,(a,b,t) in enumerate(sorted(caps),1)))
audio = "\n".join(f'<audio id="a-{i}" src="assets/{f}.mp3" data-start="{s}" data-media-start="{m}" data-duration="{e-m:.2f}" data-track-index="10" data-volume="1.2" data-fade-out="0.04"></audio>' for i,f,s,m,e,_ in V)
face = '<svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="#f7dfd4"/><path d="M12 88Q14 67 48 66Q82 67 84 88A48 48 0 0 1 12 88" fill="#d9501f"/><circle cx="48" cy="13" r="9" fill="#f4efe2"/><rect x="39" y="54" width="18" height="21" rx="8" fill="#b87352"/><rect x="27" y="22" width="42" height="43" rx="19" fill="#b87352"/><path fill="#f4efe2" d="M24 43Q18 15 46 15Q75 12 72 42Q58 33 55 24Q43 38 24 43"/><g fill="none" stroke="#2a1c17" stroke-width="2.2" stroke-linecap="round"><path d="M31 44a7 7 0 1 0 14 0a7 7 0 1 0-14 0M51 44a7 7 0 1 0 14 0a7 7 0 1 0-14 0M45 44h6M43 56q5 3 10 0"/></g></svg>'
mark = '<svg class="mark" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#fff"/><path d="M10 22 22 10M12 10h10v10" fill="none" stroke="#005c42" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
def video(name, start, dur, track=1, src=None): return f'<video id="v-{name}" src="{src or "assets/" + name + ".mp4"}" data-start="{start}" data-duration="{dur}" data-track-index="{track}" muted playsinline></video>'
# Boxes were measured on the 1600x900 page. The frame is 1.2 times larger.
def place(b, pad=0): return "left:%dpx;top:%dpx;width:%dpx;height:%dpx" % tuple(round(v * 1.2) for v in (b[0]-pad, b[1]-pad, b[2]+2*pad, b[3]+2*pad))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1920, height=1080" />
<title>Wayward demo</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
@font-face {{ font-family: Atkinson; src: url(assets/font.woff2) format("woff2"); font-weight: 200 800; }}
@font-face {{ font-family: Atkinson; src: url(assets/font-italic.woff2) format("woff2"); font-weight: 200 800; font-style: italic; }}
* {{ box-sizing: border-box; margin: 0; }}
body {{ margin: 0; background: #005c42; }}
#root {{ position: relative; width: 1920px; height: 1080px; overflow: hidden; background: #005c42; color: #12231e; font: 400 40px/1.25 Atkinson, sans-serif; isolation: isolate; }}
.scene {{ position: absolute; inset: 0; overflow: hidden; opacity: 0; }}
.green {{ background: #005c42; color: #fff; }}
.white {{ background: #fff; }}
.cam {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }}
.cam video, .cam img, .full {{ position: absolute; inset: 0; width: 1920px; height: 1080px; object-fit: cover; }}
.say {{ padding: 130px 150px; }}
.say h2 {{ font-size: 44px; font-weight: 500; color: #b9dccf; margin-bottom: 50px; }}
.say ol {{ list-style: none; padding: 0; }}
.say li {{ font-size: 92px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.5; }}
#easy {{ position: absolute; left: 150px; right: 150px; top: 330px; font-size: 150px; font-weight: 750; letter-spacing: -0.03em; line-height: 1.08; opacity: 0; }}
.card {{ position: absolute; background: #fff; border-radius: 20px; box-shadow: 0 10px 40px #12231e2e; }}
#who {{ left: 90px; bottom: 90px; padding: 24px 44px 24px 28px; display: flex; align-items: center; gap: 26px; }}
#who svg {{ width: 124px; }}
#who b {{ display: block; font-size: 58px; line-height: 1.1; }}
#letter {{ left: 90px; bottom: 90px; width: 660px; padding: 38px 44px; font-size: 46px; opacity: 0; }}
#letter small {{ display: block; font-size: 32px; color: #51635d; margin-bottom: 8px; }}
#quote {{ left: 210px; right: 210px; bottom: 56px; padding: 26px 52px; text-align: center; font-size: 56px; font-style: italic; line-height: 1.2; opacity: 0; }}
#tag {{ right: 60px; top: 50px; padding: 10px 24px; font-size: 32px; font-weight: 600; }}
.phone {{ position: absolute; right: 110px; top: 76px; width: 503px; height: 928px; border: 14px solid #12231e; border-radius: 58px; overflow: hidden; background: #e7efeb; box-shadow: 0 30px 90px #12231e66; }}
.phone video {{ width: 100%; height: 100%; object-fit: cover; }}
.sheet {{ position: absolute; top: 210px; width: 430px; border-radius: 6px; box-shadow: 0 18px 50px #00000059; }}
.title {{ display: grid; place-content: center; justify-items: center; text-align: center; }}
.mark {{ width: 150px; }}
.title h1 {{ font-size: 190px; font-weight: 750; letter-spacing: -0.035em; line-height: 1.15; }}
.title p {{ font-size: 58px; color: #d5ebe2; }}
.dim {{ position: absolute; background: #fff; opacity: 0; }}
.ring {{ position: absolute; border: 4px solid #12231e; border-radius: 14px; opacity: 0; }}
.stack {{ padding: 78px 150px; }}
.stack h2 {{ font-size: 44px; font-weight: 500; color: #51635d; margin-bottom: 26px; }}
.row {{ display: grid; grid-template-columns: 540px 1fr; align-items: center; min-height: 160px; border-top: 3px solid #d7dfdb; }}
.row b {{ font-size: 84px; font-weight: 750; letter-spacing: -0.025em; color: #005c42; }}
.row span {{ font-size: 46px; white-space: nowrap; }}
#end h1 {{ font-size: 150px; margin-top: 18px; }}
#end p {{ margin-top: 8px; }}
#links {{ margin-top: 64px; display: grid; gap: 10px; font-size: 48px; font-weight: 600; }}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{END}" data-fps="30" data-width="1920" data-height="1080">
<div id="s-walk" class="scene"><div class="cam" id="c-walk">{video("walk",9.1,5.2)}</div>
  <div class="card" id="who">{face}<div><b>Margaret</b>First visit</div></div>
  <div class="card" id="letter"><small>Her letter</small>Your appointment is in <b>Oncology</b>, level 2.</div></div>
<div id="s-eye" class="scene"><div class="cam" id="c-eye"><img id="i-eye" src="assets/eye.png" alt="" /></div>
</div>
<div id="s-clip" class="scene"><div class="cam">{video("clip",16.7,8.2,2,"assets/margaret-clip.mp4")}</div>
  {"" if HEDRA else '<div class="card" id="tag">Preview clip</div>'}
  <div class="card" id="quote"><p><span id="q1">“My letter says Oncology.</span> <span id="q2">The sign says Cancer Centre.</span> <span id="q3">Am I in the right place?”</span></p></div></div>
<div id="s-app" class="scene white"><div class="cam" id="c-app"><img id="i-still" src="assets/still.png" alt="" />
  <div class="dim" id="d1" style="{place(box["people"][0])}"></div>
  <div class="dim" id="d2" style="{place(box["people"][1])}"></div>
  <div class="dim" id="d3" style="{place(box["people"][2])}"></div>
  <div class="ring" id="ring" style="{place(box["wrong"], 5)}"></div></div></div>
<div id="s-fix" class="scene white"><div class="cam" id="c-fix">{video("fix",46.6,5.8)}</div></div>
<div id="s-lift" class="scene white"><div class="cam" id="c-lift">{video("lift",52.3,11.1)}</div></div>
<div id="s-why" class="scene white"><div class="cam" id="c-why">{video("why",63.4,19.8)}</div></div>
<div id="s-depts" class="scene white"><div class="cam" id="c-depts">{video("depts",83.2,6.4)}</div></div>
<div id="s-words" class="scene white"><div class="cam" id="c-words">{video("words",89.6,6.6)}</div></div>
<div id="s-voice" class="scene white"><div class="cam" id="c-voice">{video("voice",96.2,8.75)}</div></div>
<div id="s-batch" class="scene white"><div class="cam" id="c-batch">{video("batch",104.95,7.25)}</div></div>
<div id="s-sheets" class="scene green">{"".join(f'<img class="sheet" id="p{i}" src="assets/sheet-{l}.png" alt="" style="left:{70+i*450}px" />' for i,l in enumerate(["en","es","fr","zh"]))}</div>
<div id="s-codes" class="scene white"><div class="cam" id="c-codes">{video("codes",116.4,2.6)}</div></div>
<div id="s-lost" class="scene white"><div class="cam" id="c-lost">{video("lost",119,8.2)}</div><div class="phone" id="phone">{video("lost-phone",119,8.2,2)}</div></div>
<div id="s-own" class="scene white"><div class="cam" id="c-own">{video("own",127.2,9.6)}</div></div>
<div id="s-team" class="scene white"><div class="cam" id="c-team">{video("team",136.8,6.6)}</div><div class="phone" id="phone2">{video("team-phone",136.8,6.6,2)}</div></div>
<div id="s-say" class="scene green say" style="opacity:1"><div id="told"><h2>Reception says</h2><ol><li id="l1">At reception, go east.</li><li id="l2">Take the stairs to level 2.</li><li id="l3">Continue to the junction.</li><li id="l4">Follow signs for Oncology.</li></ol></div><div id="easy">Easy.<br />If you already<br />know the way.</div></div>
<div id="s-title" class="scene green title" style="opacity:1"><div id="t1">{mark}<h1>Wayward</h1><p>Test directions before a real person gets lost.</p></div></div>
<div id="s-stack" class="scene white stack" style="opacity:1"><h2>Built with</h2>
  <div class="row" id="r1"><b>AssemblyAI</b><span>Transcribes directions and times every word</span></div>
  <div class="row" id="r2"><b>Convex</b><span>Runs the simulation, syncs it live, hosts the site</span></div>
  <div class="row" id="r3"><b>WorkOS</b><span>Signs in the hospital’s review team</span></div>
  <div class="row" id="r4"><b>Sentry</b><span>Reports errors with people’s words stripped out</span></div>
  <div class="row" id="r5"><b>Hedra</b><span>{"Brings Margaret to life on camera" if HEDRA else "Next: brings Margaret to life on camera"}</span></div></div>
<div id="s-end" class="scene green title" style="opacity:1"><div id="end">{mark}<h1>Wayward</h1><p>Find where your directions fail before a visitor does.</p><div id="links"><div>exciting-oriole-49.convex.site</div><div>github.com/PeytonLi/Wayward</div></div></div></div>
{audio}
<audio id="a-margaret" src="assets/margaret-cut.wav" data-start="16.9" data-duration="8.3" data-track-index="11" data-volume="1.1"></audio>
<audio id="a-word" src="assets/reception.wav" data-start="102.75" data-media-start="6.1" data-duration="1.1" data-track-index="11" data-volume="0.9"></audio>
<audio id="a-music" src="assets/music-long.mp3" data-start="0" data-duration="{END}" data-track-index="12" data-volume="0.13" data-fade-in="1" data-fade-out="3"></audio>
</div>
<script>
window.__timelines = window.__timelines || {{}};
const t = gsap.timeline({{ paused: true }});
const io = "power2.inOut", out = "power3.out";
// Camera over a 1600x900 app frame: centre on (x, y) at zoom z, never past the frame's edge.
function view(x, y, z) {{
  const k = (c, size) => Math.min(0, Math.max(size - size * z, size / 2 - c * 1.2 * z));
  return {{ x: k(x, 1920), y: k(y, 1080), scale: z }};
}}
function cam(id, from, moves) {{
  t.set(id, view(...from), 0);
  let last = from;
  for (const [at, dur, ...to] of moves) {{ t.fromTo(id, view(...last), {{ ...view(...to), duration: dur, ease: io, immediateRender: false }}, at); last = to; }}
}}
const cut = (id, a, b) => {{ t.set(id, {{ opacity: 1 }}, a); t.set(id, {{ opacity: 0 }}, b); }};
const rise = (id, at, d = 0.5) => t.fromTo(id, {{ opacity: 0, y: 36 }}, {{ opacity: 1, y: 0, duration: d, ease: out }}, at);
const slideIn = (id, at) => t.fromTo(id, {{ yPercent: 100 }}, {{ yPercent: 0, duration: 0.55, ease: "power3.inOut" }}, at);
const slideOut = (id, at) => t.fromTo(id, {{ yPercent: 0 }}, {{ yPercent: -100, duration: 0.55, ease: "power3.inOut", immediateRender: false }}, at);
// 1. The directions, as spoken
rise("#l1", 0.55); rise("#l2", 1.95); rise("#l3", 3.35); rise("#l4", 4.65);
t.fromTo("#told", {{ opacity: 1 }}, {{ opacity: 0, duration: 0.3 }}, 6.7);
rise("#easy", 6.95); slideOut("#s-say", 8.85);
// 2. Margaret
cut("#s-walk", 8.8, 13.95);
t.fromTo("#c-walk", {{ scale: 1.02, x: 0, y: 0 }}, {{ scale: 1.14, x: -130, y: -60, duration: 5.2, ease: "none" }}, 8.8);
rise("#who", 9.6); t.to("#who", {{ opacity: 0, duration: 0.25 }}, 11.95); rise("#letter", 12.15);
cut("#s-eye", 13.95, 16.7); cut("#s-clip", 16.7, 25.9);
t.fromTo("#c-eye", {{ scale: 1.02, x: -19, y: -8 }}, {{ scale: 1.16, x: -154, y: -30, duration: 5, ease: "none" }}, 13.95);
rise("#quote", 16.8);
t.fromTo("#q1", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 16.95);
t.fromTo("#q2", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 19.85);
t.fromTo("#q3", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 23.6);
// 3. Title
slideIn("#s-title", 25.35); rise("#t1", 25.75); slideOut("#s-title", 29.45);
// 4. The studio, then each visitor by name
cut("#s-app", 29.3, 46.6);
cam("#c-app", [800, 450, 1], [[30.2, 1.0, 800, 808, 1.1], [32.0, 1.2, 616, 430, 1.3], [35.0, 1.1, 1402, 292, 1.7], [42.5, 1.1, 1353, 808, 1.9], [44.9, 1.3, 1402, 420, 1.7]]);
const dim = (id, a, b) => {{ t.fromTo(id, {{ opacity: 0 }}, {{ opacity: 0.72, duration: 0.25, immediateRender: false }}, a); t.to(id, {{ opacity: 0, duration: 0.25 }}, b); }};
dim("#d1", 37.75, 42.4); dim("#d2", 35.5, 37.75); dim("#d2", 39.4, 42.4); dim("#d3", 35.5, 39.4);
t.fromTo("#ring", {{ opacity: 0, scale: 1.12 }}, {{ opacity: 1, scale: 1, duration: 0.35, ease: out }}, 43.85);
t.to("#ring", {{ opacity: 0, duration: 0.2 }}, 45.0);
// 5. Fix
cut("#s-fix", 46.6, 52.3);
cam("#c-fix", [1402, 420, 1.7], [[48.0, 1.2, 800, 450, 1]]);
// 6. A lift breaks
cut("#s-lift", 52.3, 63.4);
cam("#c-lift", [800, 450, 1], [[52.4, 0.9, 795, 476, 1.6], [54.3, 1.0, 800, 450, 1]]);
// 7. Why it matters
cut("#s-why", 63.4, 83.2);
cam("#c-why", [800, 450, 1], [[66.6, 1.1, 800, 400, 1.25], [71.1, 0.9, 800, 450, 1], [74.2, 1.1, 760, 300, 1.12], [79.9, 1, 800, 450, 1]]);
// 8. Every department, every word
cut("#s-depts", 83.2, 89.6);
cam("#c-depts", [800, 450, 1], [[83.7, 0.9, 420, 260, 1.45], [87.9, 0.8, 640, 330, 1.2]]);
cut("#s-words", 89.6, 96.2);
cam("#c-words", [800, 450, 1], []);
// 9. Voice
cut("#s-voice", 96.2, 104.95);
cam("#c-voice", [800, 450, 1], [[97.8, 1.0, 800, 420, 1.5]]);
// 10. Letters and languages
cut("#s-batch", 104.95, 112.2);
cam("#c-batch", [800, 450, 1], [[105.0, 1.0, 800, 450, 1.25]]);
cut("#s-sheets", 112.2, 116.4);
["#p0", "#p1", "#p2", "#p3"].forEach((id, i) => t.fromTo(id, {{ y: 900, rotation: 4 }}, {{ y: i % 2 ? 40 : 0, rotation: [-1.5, 1, -0.8, 1.4][i], duration: 0.6, ease: out }}, 112.25 + i * 0.2));
// 11. Someone real gets lost
cut("#s-codes", 116.4, 119);
cam("#c-codes", [800, 450, 1], [[117.4, 0.8, 800, 450, 1.3]]);
cut("#s-lost", 119, 127.2);
cam("#c-lost", [800, 450, 1], [[119.1, 1.0, 760, 400, 1.25]]);
t.fromTo("#phone", {{ y: 1100 }}, {{ y: 0, duration: 0.7, ease: out }}, 119.4);
// 12. Your own building, then sign-off
cut("#s-own", 127.2, 136.8);
cam("#c-own", [800, 450, 1], []);
cut("#s-team", 136.8, 143.4);
cam("#c-team", [800, 450, 1], [[136.9, 1.0, 1020, 450, 1.25]]);
t.fromTo("#phone2", {{ y: 1100 }}, {{ y: 0, duration: 0.7, ease: out }}, 137.2);
// 13. Stack
slideIn("#s-stack", 142.85); rise("#r1", 143.15); rise("#r2", 143.5); rise("#r3", 147.5); rise("#r4", 149.4); rise("#r5", 152.6);
// 14. End
slideIn("#s-end", 155.25); rise("#end", 155.7); rise("#links", 158.5);
window.__timelines.main = t;
</script></body></html>'''
open("index.html","w",encoding="utf8",newline="\n").write(html)
