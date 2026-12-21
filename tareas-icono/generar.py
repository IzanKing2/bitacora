#!/usr/bin/env python3
"""Genera el icono (check blanco sobre cuadrado índigo) en PNG y ICO, sin dependencias."""
import math, struct, zlib, os
AQUI = os.path.dirname(os.path.abspath(__file__))
INDIGO = (0x43, 0x38, 0xCA); BLANCO = (255, 255, 255)

def dist_segmento(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))

def render(s):
    r = 0.22 * s                      # radio de las esquinas
    w = 0.115 * s                     # grosor del check
    pts = [(0.27 * s, 0.53 * s), (0.44 * s, 0.70 * s), (0.75 * s, 0.33 * s)]
    filas = []
    for y in range(s):
        fila = bytearray([0])
        for x in range(s):
            px, py = x + 0.5, y + 0.5
            qx, qy = abs(px - s / 2) - (s / 2 - r), abs(py - s / 2) - (s / 2 - r)
            d = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r
            alfa = max(0.0, min(1.0, 0.5 - d))
            dc = min(dist_segmento(px, py, *pts[0], *pts[1]), dist_segmento(px, py, *pts[1], *pts[2])) - w / 2
            c = max(0.0, min(1.0, 0.5 - dc))
            col = [round(INDIGO[i] + (BLANCO[i] - INDIGO[i]) * c) for i in range(3)]
            fila += bytes(col + [round(alfa * 255)])
        filas.append(bytes(fila))
    return b''.join(filas)

def png(s):
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', s, s, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(render(s), 9)) + chunk(b'IEND', b''))

tam = [16, 32, 48, 64, 96, 128, 192, 256, 512]
datos = {s: png(s) for s in tam}
for s in tam:
    open(os.path.join(AQUI, f'icon-{s}.png'), 'wb').write(datos[s])
ico = [16, 32, 48, 64, 128, 256]
cab = struct.pack('<HHH', 0, 1, len(ico))
off = 6 + 16 * len(ico); ent = b''; cuerpo = b''
for s in ico:
    d = datos[s]
    ent += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(d), off + len(cuerpo)); cuerpo += d
open(os.path.join(AQUI, 'icono.ico'), 'wb').write(cab + ent + cuerpo)
print('ok', sorted(os.listdir(AQUI)))
