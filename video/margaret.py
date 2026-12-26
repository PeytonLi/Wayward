"""Stand-in clip: moves the portrait's mouth and eyes to Margaret's recorded line.
A Hedra clip saved over public/voice/margaret-oncology.mp4 replaces it in the app and the video.
Usage: python video/margaret.py (needs numpy, opencv-python and ffmpeg)"""
import subprocess
from multiprocessing import Pool
import cv2
import numpy as np
FPS, RATE = 30, 16000
voice = "public/voice/margaret-oncology.mp3"
face = cv2.imread("video/assets/margaret.png").astype(np.float32)
H, W = face.shape[:2]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", voice, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
sound = np.frombuffer(raw, np.float32)
frames = int(len(sound) / RATE * FPS)
def window(n, size=0.05):
    a = int((n / FPS - size / 2) * RATE)
    return sound[max(0, a):max(1, a + int(size * RATE))]
loud = np.array([np.sqrt(np.mean(window(n) ** 2)) for n in range(frames)])
loud = np.clip(loud / np.percentile(loud, 92), 0, 1) ** 0.8
loud[loud < 0.12] = 0
def pitch(n):  # Hissier sounds have wider, flatter mouths.
    s = window(n)
    f = np.abs(np.fft.rfft(s * np.hanning(len(s))))
    return float((f * np.linspace(0, 1, len(f))).sum() / (f.sum() + 1e-6))
hiss = np.clip((np.array([pitch(n) for n in range(frames)]) - 0.15) / 0.3, 0, 1)
opening = np.convolve(loud * (1 - 0.6 * hiss), [0.2, 0.6, 0.2], "same") * 17
x, y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
left, right = 588, 696
u = (x - (left + right) / 2) / ((right - left) / 2)
lip = 412.5 - 6.5 * u - 1.6 * u * u  # where the lips meet
wide = np.clip(1 - u * u, 0, 1) ** 0.6
jaw = np.exp(-((u / 1.25) ** 4))
eyes = [(563, 296, 34, 21, 0.03), (700, 281, 33, 21, -0.2)]
blinks = [1.3, 3.05, 5.2, 7.35]
def draw(n):
    t, o = n / FPS, opening[n]
    gap = o * wide
    # Below the lips everything drops with the jaw, fading out under the chin.
    low = lip + gap
    reach = 78.0
    d = np.clip(y - low, 0, None)
    move = np.where(gap > 0, gap, 0) * np.clip(1 - d / reach, 0, 1) ** 1.3
    chin = o * 0.55 * jaw * np.clip(d / 26, 0, 1) * np.clip(1 - d / reach, 0, 1)
    sy = np.where(y > low, y - np.maximum(move, chin), y)
    lift = 0.18 * gap * np.clip(1 - (lip - y) / 22, 0, 1)
    sy = np.where(y <= lip, y + lift, sy)
    for cx, cy, hw, hh, tilt in eyes:
        c = max((max(0, 1 - abs(t - b) / 0.1) for b in blinks), default=0)
        if not c: continue
        e = (x - cx) / hw
        arc = np.sqrt(np.clip(1 - e * e, 0, 1))
        mid = cy + tilt * (x - cx)
        top, bottom = mid - hh * arc - 2, mid + hh * arc + 4
        crease = top - 13
        lid = top + c * (bottom - top)
        inside = (np.abs(e) < 1) & (y > crease) & (y < lid)
        # Lashes ride on the edge of the lid. Only the skin above them stretches.
        lashes = 5
        skin = crease + (y - crease) * (top - lashes - crease) / np.maximum(lid - lashes - crease, 1)
        sy = np.where(inside, np.where(y > lid - lashes, y - (lid - top), skin), sy)
    img = cv2.remap(face, x, sy.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    if o > 0.4:
        inner = lip - 0.18 * gap
        depth = (y - inner) / np.maximum(low - inner, 0.1)
        mask = np.clip(np.minimum(y - inner, low - y) + 0.5, 0, 1) * (wide > 0)
        mouth = np.zeros_like(img) + np.array([30, 22, 62], np.float32)
        teeth = np.clip((0.42 - depth) * 5, 0, 1) * np.clip((o - 4) / 5, 0, 1) * np.clip(1.15 - np.abs(u) * 1.5, 0, 1)
        tongue = np.clip((depth - 0.62) * 4, 0, 1) * np.clip(1 - np.abs(u) * 1.5, 0, 1)
        mouth += teeth[..., None] * (np.array([205, 220, 228], np.float32) - mouth) * 0.9
        mouth += tongue[..., None] * (np.array([78, 72, 150], np.float32) - mouth) * 0.7
        img += cv2.GaussianBlur(mask, (0, 0), 0.7)[..., None] * (mouth - img)
    # A little sway and a nod with each stressed word.
    m = cv2.getRotationMatrix2D((W / 2, H), 0.7 * np.sin(t * 1.3) + 0.35 * np.sin(t * 2.9), 1.045 + 0.006 * np.sin(t * 0.8))
    m[1, 2] += np.convolve(opening, np.ones(9) / 9, "same")[n] * 0.35 + 6
    return np.clip(cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT), 0, 255).astype(np.uint8).tobytes()
if __name__ == "__main__":
    out = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", voice, "-c:v", "libx264", "-crf", "20", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "public/voice/margaret-oncology.mp4"], stdin=subprocess.PIPE)
    with Pool(6) as pool:
        for image in pool.imap(draw, range(frames), 4):
            out.stdin.write(image)
    out.stdin.close()
    raise SystemExit(out.wait())
