# Erzeugt die App-Symbole (einmalig ausführen: python3 icons/make_icons.py)
from PIL import Image, ImageDraw

def icon(size, path):
    img = Image.new("RGB", (size, size), "#0B7A5F")
    d = ImageDraw.Draw(img)
    s = size / 512
    # Weißer Haken
    d.line([(150*s, 270*s), (225*s, 345*s), (365*s, 180*s)], fill="white", width=int(48*s), joint="curve")
    for x, y in [(150, 270), (365, 180)]:
        r = 24*s
        d.ellipse([x*s-r, y*s-r, x*s+r, y*s+r], fill="white")
    img.save(path)

icon(512, "icons/icon-512.png")
icon(192, "icons/icon-192.png")
icon(180, "icons/apple-touch-icon.png")
