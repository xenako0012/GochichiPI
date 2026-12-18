#!/usr/bin/env python3
"""Genera los módulos TypeScript con imágenes embebidas (data URI base64).

Por qué: el acceso a GitHub usado para subir este trabajo solo admite
archivos de texto UTF-8; un PNG subido por esa vía queda guardado como
texto y corrupto. Para que no haga falta subir ningún binario a mano,
los sprites y las capturas viajan dentro del código como data URI.

Cómo volver a PNG normales: guarda los PNG en
  GochichiPI/public/pets/*.png
  InicioBGC/public/documentos/imagenes/*.png
y cambia petSprites.ts / las plantillas de InicioBGC para usar las rutas
/pets/<nombre>.png y /documentos/imagenes/<nombre>.png; después borra
los módulos generados y este script.

Uso: python3 scripts/generar_imagenes_embebidas.py
Requiere Pillow (pip install Pillow) solo para recomprimir las capturas.
"""
import base64
import io
import os
import re
from collections import deque

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Formas base antiguas (ya no las usa el juego desde la versión 8; se
# conservan embebidas hasta limpiarlas).
PETS = ["brotito", "orejitas", "cometin"]

# Sprites pixel art de la versión 8 (rama de Belen): 9 formas estáticas
# y sus hojas de 4 fotogramas. Viajan embebidos porque la subida a
# GitHub disponible solo admite texto y no puede sustituir los PNG
# públicos de public/evolutions/ (que en main siguen siendo las
# ilustraciones HD). Solo se regeneran si el PNG local ya es pixel art
# indexado ligero (colorType 3); si es el HD, se conserva el módulo.
PIXEL_SPRITES = [
    f"{especie}-{etapa}{sufijo}"
    for especie in ("escarabajo", "conejo-flor", "medusa")
    for etapa in ("intermedia", "final", "suprema")
    for sufijo in ("", "-sheet")
]

# Sprites de objeto cuyo PNG público trae restos de otra imagen pegados
# (640x556 sin recortar, con fragmentos de fondo alrededor del dibujo).
# Se limpian al generar (ver limpiar_sprite_con_restos) y se embeben;
# el resto de items ya son PNG limpios y se sirven desde public/items/.
ITEMS_LIMPIOS = ["baya_roja", "pastel_musgo"]

CAPTURAS = [
    "v5-evolucion-claro-etapa2",
    "v7-cuidados-feedback", "v7-ajedrez-consola", "v7-ajedrez-movil",
    "v8-hexagonal-consola", "v8-hexagonal-movil",
    "party-real-sala-espera", "party-real-mira-fuera",
    "party-real-resultado-compartido",
    "catalogo-nav-movil", "catalogo-minijuegos-movil",
    "catalogo-minijuegos-ordenador",
    "personajes-claro-cometin", "personajes-hoja-sprites",
    "personajes-claro-brotito", "personajes-claro-orejitas",
    "personajes-seleccion-huevo", "personajes-evolucion-cosmorion",
    "personajes-claro-cosmorion-movil",
    "v10-pausa-salto-ritmico", "v10-secuencia-luces-pista",
    "v10-catalogo-sin-marcas",
    "v11-ritmo-movil-antes", "v11-ritmo-movil-despues",
    "v11-luces-movil-despues", "v11-recoleccion-tablet-despues",
    "v11-ritmo-ordenador-despues",
    "v11-claro-movil-antes", "v11-claro-movil-despues",
    "v11-mapa-movil-antes", "v11-mapa-movil-despues",
    "v12-solicitud-recibida", "v12-amigos-claro", "v12-eventos-progreso",
    "v12-notificaciones", "v12-amigos-movil",
    "v13-portada-ordenador", "v13-portada-movil",
    "v13-entrada-v12-ordenador",
    "v13-oda-normal", "v13-oda-respondiendo", "v13-oda-bien",
    "v13-oda-positivo", "v13-oda-triste", "v13-oda-movil",
    "v14-portada-ordenador", "v14-entrada-ordenador",
    "v14-cueva-ordenador", "v14-entrada-movil", "v14-cueva-movil",
    "v14-cofre-abriendose", "v14-coleccion-cofres", "v14-cofre-movil",
    "v14-avisos-ordenador",
    "v15-login-avisos-ordenador", "v15-compra-libro-ordenador",
    "v15-cuidado-movil", "v15-salon-invalido-ordenador",
    "v16-portada-ordenador", "v16-seleccion-huevo-ordenador",
    "v16-intro-ordenador", "v16-entrada-consola-ordenador",
    "v16-libro-ordenador", "v16-mapa-ordenador",
    "v16-libro-movil", "v16-mapa-movil", "v16-404-ordenador",
    "v17-antes-despues", "v17-seleccion-huevo-ordenador",
    "v17-evolucion-ordenador", "v17-claro-suprema-ordenador",
    "v17-claro-movil",
    "v18-chat-ordenador", "v18-chat-no-sabe-ordenador",
    "v18-chat-movil",
    "v19-portada-ordenador", "v19-actualizaciones-ordenador",
    "v19-chat-yan-ordenador", "v19-portada-movil",
    "v20-fruta-libro-antes", "v20-fruta-libro-despues",
    "v21-poblado-antes", "v21-poblado-despues",
    "v21-poblado-casa-cerrada", "v21-poblado-movil",
    "v22-casas-antes", "v22-casas-despues", "v22-casa-huerto",
]

# Imágenes que necesitan transparencia: se embeben como PNG tal cual
# (la criatura de llama cósmica de la Cueva, sin fondo blanco).
CAPTURAS_PNG = ["criatura-llama-cosmica"]

HEADER = ("// GENERADO por scripts/generar_imagenes_embebidas.py — no editar a mano.\n"
          "// Imágenes embebidas como data URI porque la subida a GitHub\n"
          "// disponible solo admite texto UTF-8 (un PNG quedaría corrupto).\n")


def data_uri_png(path):
    with open(path, "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def data_uri_jpeg(path, max_width=1000, quality=78):
    img = Image.open(path).convert("RGB")
    if img.width > max_width:
        img = img.resize((max_width, round(img.height * max_width / img.width)),
                         Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=quality, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def write_module(path, export_name, entries):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    lines = [HEADER, f"export const {export_name}: Record<string, string> = {{"]
    for key, uri in entries:
        lines.append(f'  "{key}": "{uri}",')
    lines.append("};\n")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(path, os.path.getsize(path), "bytes")


def entradas_existentes(path):
    """Lee las entradas ya embebidas en un módulo generado.

    Las capturas fuente de versiones antiguas no siempre están en el
    árbol de trabajo; sin esto, regenerar el módulo las perdería.
    """
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return dict(re.findall(r'"([^"]+)":\s*"(data:[^"]+)"', f.read()))


def buscar_captura(name):
    """Busca el PNG fuente de una captura de InicioBGC.

    Primero en public/documentos/imagenes y, si no está, en
    InicioBGC/capturas-v13, capturas-v14, capturas-v15, capturas-v16, capturas-v17, capturas-v18, capturas-v19, capturas-v20, capturas-v21 o capturas-v22 (capturas fuente sin versionar).
    """
    for carpeta in (os.path.join(ROOT, "InicioBGC", "public", "documentos",
                                 "imagenes"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v13"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v14"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v15"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v16"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v17"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v18"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v19"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v20"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v21"),
                    os.path.join(ROOT, "InicioBGC", "capturas-v22")):
        ruta = os.path.join(carpeta, name + ".png")
        if os.path.exists(ruta):
            return ruta
    return None


def limpiar_sprite_con_restos(path):
    """Quita los restos de fondo de un sprite y lo deja como el resto.

    baya_roja.png y pastel_musgo.png llegaron sin recortar (640x556) con
    fragmentos de otra imagen pegados alrededor del dibujo. El dibujo
    tiene contorno oscuro cerrado, así que se rellena desde el borde sin
    cruzar píxeles oscuros opacos (el contorno): todo lo alcanzado es
    resto y se vuelve transparente; lo encerrado por el contorno se
    conserva tal cual. Después se recorta, se reduce a 160 px de lado
    mayor con margen de 4 (como los demás items) y se cuantiza a 256
    colores para que el data URI pese poco.
    """
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    px = img.load()
    barrera = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 100 and (r + g + b) / 3 < 90:
                barrera[y * w + x] = 1
    exterior = bytearray(w * h)
    cola = deque()
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            if not barrera[i] and not exterior[i]:
                exterior[i] = 1
                cola.append(i)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            if not barrera[i] and not exterior[i]:
                exterior[i] = 1
                cola.append(i)
    while cola:
        i = cola.popleft()
        x, y = i % w, i // w
        for j in (i - 1 if x > 0 else -1, i + 1 if x < w - 1 else -1,
                  i - w if y > 0 else -1, i + w if y < h - 1 else -1):
            if j >= 0 and not barrera[j] and not exterior[j]:
                exterior[j] = 1
                cola.append(j)
    limpio = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    salida = limpio.load()
    for y in range(h):
        for x in range(w):
            if not exterior[y * w + x]:
                salida[x, y] = px[x, y]
    limpio = limpio.crop(limpio.getchannel("A").getbbox())
    escala = 152 / max(limpio.size)
    limpio = limpio.resize(
        (max(1, round(limpio.width * escala)),
         max(1, round(limpio.height * escala))), Image.LANCZOS)
    lienzo = Image.new("RGBA", (limpio.width + 8, limpio.height + 8),
                       (0, 0, 0, 0))
    lienzo.paste(limpio, (4, 4), limpio)
    buf = io.BytesIO()
    lienzo.quantize(colors=256, method=Image.FASTOCTREE).save(
        buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(
        buf.getvalue()).decode()


def generar_avatar_yan():
    """Avatar de Yan (gato blanco con gafas rojas) embebido como data URI.

    Fuente: InicioBGC/capturas-v19/yan-avatar.webp (sin versionar, como
    las demás capturas fuente). Se reduce a 512 px y se re-codifica en
    WebP para que el módulo de texto pese poco. Si la fuente no está,
    se conserva el módulo ya generado.
    """
    ruta_modulo = os.path.join(ROOT, "InicioBGC", "src", "app", "shared",
                               "yan-avatar.ts")
    ruta_fuente = os.path.join(ROOT, "InicioBGC", "capturas-v19",
                               "yan-avatar.webp")
    if not os.path.exists(ruta_fuente):
        if os.path.exists(ruta_modulo):
            print(ruta_modulo, "conservado (sin fuente)")
            return
        raise SystemExit("Falta el avatar de Yan y no estaba embebido")
    img = Image.open(ruta_fuente).convert("RGB")
    if img.width > 512:
        img = img.resize((512, round(img.height * 512 / img.width)),
                         Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=82, method=6)
    uri = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
    with open(ruta_modulo, "w", encoding="utf-8") as f:
        f.write(HEADER)
        f.write("// Avatar de Yan: gato blanco pixel art con gafas rojas.\n")
        f.write(f'export const YAN_AVATAR = "{uri}";\n')
    print(ruta_modulo, os.path.getsize(ruta_modulo), "bytes")


def main():
    generar_avatar_yan()
    ruta_pets = os.path.join(ROOT, "GochichiPI", "src", "assets",
                             "petSpritesData.ts")
    previas = entradas_existentes(ruta_pets)
    pets = []
    for name in PETS:
        ruta = os.path.join(ROOT, "GochichiPI", "public", "pets",
                            name + ".png")
        if os.path.exists(ruta):
            pets.append((name, data_uri_png(ruta)))
        elif name in previas:
            pets.append((name, previas[name]))
        else:
            raise SystemExit(f"Falta el sprite {name} y no estaba embebido")
    write_module(ruta_pets, "PET_SPRITE_DATA", pets)

    ruta_items = os.path.join(ROOT, "GochichiPI", "src", "assets",
                              "itemSpritesData.ts")
    previas = entradas_existentes(ruta_items)
    items = []
    for name in ITEMS_LIMPIOS:
        ruta = os.path.join(ROOT, "GochichiPI", "public", "items",
                            name + ".png")
        if os.path.exists(ruta):
            items.append((name, limpiar_sprite_con_restos(ruta)))
        elif name in previas:
            items.append((name, previas[name]))
        else:
            raise SystemExit(f"Falta el sprite {name} y no estaba embebido")
    write_module(ruta_items, "ITEM_SPRITE_DATA", items)

    ruta_pixel = os.path.join(ROOT, "GochichiPI", "src", "assets",
                              "petPixelSpritesData.ts")
    previas = entradas_existentes(ruta_pixel)
    pixel = []
    for name in PIXEL_SPRITES:
        ruta = os.path.join(ROOT, "GochichiPI", "public", "evolutions",
                            name + ".png")
        es_pixel = False
        if os.path.exists(ruta):
            with open(ruta, "rb") as f:
                cabecera = f.read(26)
            es_pixel = len(cabecera) == 26 and cabecera[25] == 3
        if es_pixel:
            pixel.append((name, data_uri_png(ruta)))
        elif name in previas:
            pixel.append((name, previas[name]))
        else:
            raise SystemExit(
                f"Falta el sprite pixel {name}: ejecuta antes "
                "GochichiPI/scripts/pixelize-evolutions.mjs")
    write_module(ruta_pixel, "PET_PIXEL_SPRITE_DATA", pixel)

    ruta_caps = os.path.join(ROOT, "InicioBGC", "src", "app",
                             "imagenes-embebidas.ts")
    # El módulo se parte en dos mitades (imagenes-embebidas-1/2.ts) porque
    # el archivo único superó el tamaño máximo de la subida de texto a
    # GitHub; imagenes-embebidas.ts queda como re-export que las une.
    rutas_partes = [
        os.path.join(ROOT, "InicioBGC", "src", "app",
                     f"imagenes-embebidas-{n}.ts")
        for n in (1, 2)
    ]
    previas = {}
    for ruta in [ruta_caps] + rutas_partes:
        previas.update(entradas_existentes(ruta))
    caps = []
    for name in CAPTURAS:
        ruta = buscar_captura(name)
        if ruta is not None:
            caps.append((name, data_uri_jpeg(ruta)))
        elif name in previas:
            caps.append((name, previas[name]))
        else:
            raise SystemExit(f"Falta la captura {name} y no estaba embebida")
    for name in CAPTURAS_PNG:
        ruta = buscar_captura(name)
        if ruta is not None:
            caps.append((name, data_uri_png(ruta)))
        elif name in previas:
            caps.append((name, previas[name]))
        else:
            raise SystemExit(f"Falta la imagen {name} y no estaba embebida")
    mitad = (len(caps) + 1) // 2
    write_module(rutas_partes[0], "IMAGENES_EMBEBIDAS_1", caps[:mitad])
    write_module(rutas_partes[1], "IMAGENES_EMBEBIDAS_2", caps[mitad:])
    with open(ruta_caps, "w", encoding="utf-8") as f:
        f.write(HEADER)
        f.write("// Une las dos mitades generadas; ver el script para el porqué.\n")
        f.write("import { IMAGENES_EMBEBIDAS_1 } from './imagenes-embebidas-1';\n")
        f.write("import { IMAGENES_EMBEBIDAS_2 } from './imagenes-embebidas-2';\n\n")
        f.write("export const IMAGENES_EMBEBIDAS: Record<string, string> = {\n")
        f.write("  ...IMAGENES_EMBEBIDAS_1,\n  ...IMAGENES_EMBEBIDAS_2,\n};\n")
    print(ruta_caps, os.path.getsize(ruta_caps), "bytes")


if __name__ == "__main__":
    main()
