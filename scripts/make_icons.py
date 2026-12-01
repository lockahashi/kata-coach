"""Rasterize the app icon (red circle crossed by a white belt) into PNGs without extra libraries."""
import struct, sys, zlib, os

def png(size, path, pad=0.0):
    bg, red, belt = (15, 17, 21), (214, 58, 58), (244, 241, 234)
    c = size / 2
    r = size * (0.34 - pad)
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            px = bg
            dx, dy = x + 0.5 - c, y + 0.5 - c
            if dx * dx + dy * dy <= r * r:
                px = red
            if abs(dy) <= size * 0.06 and abs(dx) <= size * 0.37:
                px = belt
            if -size * 0.06 <= dy <= size * 0.22 and abs(dx) <= size * 0.06:
                px = belt
            row += bytes(px)
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

out = sys.argv[1]
png(192, os.path.join(out, 'icon-192.png'))
png(512, os.path.join(out, 'icon-512.png'))
png(180, os.path.join(out, 'apple-touch-icon.png'))
