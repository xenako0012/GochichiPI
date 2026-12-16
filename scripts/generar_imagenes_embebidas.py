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

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PETS = ["brotito", "florabrote", "arboris", "orejitas", "lunareja",
        "celestina", "cometin", "astrolin", "cosmorion"]

CAPTURAS = [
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
]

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


def existing_entries(module_path):
    """Entradas ya embebidas en un módulo generado (clave -> data URI)."""
    if not os.path.exists(module_path):
        return {}
    with open(module_path, encoding="utf-8") as f:
        return dict(re.findall(r'^  "([^"]+)": "(data:[^"]+)",$', f.read(), re.M))


def resolve_entries(names, source_path, module_path, encode):
    """PNG presente -> se embebe de nuevo; PNG ausente -> se conserva la
    entrada ya embebida (los PNG originales no viajan en el repositorio,
    solo su data URI). Falla solo si no hay ni PNG ni entrada previa."""
    previous = existing_entries(module_path)
    entries = []
    for name in names:
        path = source_path(name)
        if os.path.exists(path):
            entries.append((name, encode(path)))
        elif name in previous:
            entries.append((name, previous[name]))
        else:
            raise SystemExit(f"Falta {path} y no hay entrada embebida previa de {name}")
    return entries


def main():
    pets_module = os.path.join(ROOT, "GochichiPI", "src", "assets",
                               "petSpritesData.ts")
    pets = resolve_entries(
        PETS,
        lambda name: os.path.join(ROOT, "GochichiPI", "public", "pets",
                                  name + ".png"),
        pets_module, data_uri_png)
    write_module(pets_module, "PET_SPRITE_DATA", pets)

    caps_module = os.path.join(ROOT, "InicioBGC", "src", "app",
                               "imagenes-embebidas.ts")
    caps = resolve_entries(
        CAPTURAS,
        lambda name: os.path.join(ROOT, "InicioBGC", "public", "documentos",
                                  "imagenes", name + ".png"),
        caps_module, data_uri_jpeg)
    write_module(caps_module, "IMAGENES_EMBEBIDAS", caps)


if __name__ == "__main__":
    main()
