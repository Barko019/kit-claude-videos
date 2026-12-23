"""Gera catalogo.json e galeria.html a partir do que está nas pastas da biblioteca.

Uso: python catalogo.py
Rode depois de baixar qualquer coisa nova.
"""
import html
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FERR = RAIZ / "ferramentas"

# Locais prontos: céu + chão + mood do motor. Usados por montarLocal(stage, nome) em locais.js.
LOCAIS = {
    "pista_dia":          {"hdri": "kloofendal_48d_partly_cloudy_puresky", "chao": "asphalt_02", "mood": "day_race", "chaoOpts": {"ladrilho": 4}},
    "pista_sol_forte":    {"hdri": "kloofendal_43d_clear_puresky", "chao": "asphalt_02", "mood": "day_race", "chaoOpts": {"ladrilho": 4}},
    "pista_chuva":        {"hdri": "overcast_soil_puresky", "chao": "asphalt_02", "mood": "rain_storm", "chaoOpts": {"ladrilho": 4, "cor": 0x9a9a9a}, "dica": "some stage.addReflectiveFloor() por cima para o asfalto molhado"},
    "pista_tempestade":   {"hdri": "approaching_storm", "chao": "asphalt_02", "mood": "rain_storm", "chaoOpts": {"ladrilho": 4, "cor": 0x8a8a8a}},
    "pista_noite":        {"hdri": "shanghai_bund", "chao": "asphalt_02", "mood": "night_floodlit", "hdriOpts": {"desfoque": 0.12}, "chaoOpts": {"ladrilho": 4}},
    "pista_por_do_sol":   {"hdri": "industrial_sunset_puresky", "chao": "asphalt_02", "mood": "sunset_callback", "chaoOpts": {"ladrilho": 4}},
    "estrada_campo":      {"hdri": "rural_asphalt_road", "chao": "asphalt_02", "mood": "day_race", "chaoOpts": {"ladrilho": 4}},
    "box_f1":             {"hdri": "autoshop_01", "chao": "concrete_floor_worn_001", "mood": "garage_glossy", "hdriOpts": {"desfoque": 0.08}, "chaoOpts": {"ladrilho": 3}},
    "garagem":            {"hdri": "garage", "chao": "concrete_floor_02", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 3}},
    "garagem_claraboia":  {"hdri": "skylit_garage", "chao": "concrete_floor_02", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 3}},
    "estacionamento":     {"hdri": "parking_garage", "chao": "concrete_floor_worn_001", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 3}},
    "galpao":             {"hdri": "empty_warehouse_01", "chao": "concrete_floor_worn_001", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 3}},
    "hangar":             {"hdri": "hangar_interior", "chao": "concrete_floor_02", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 3}},
    "estudio":            {"hdri": "studio_small_09", "mood": "garage_glossy", "hdriOpts": {"desfoque": 0.25}, "dica": "use stage.addReflectiveFloor() como chão"},
    "estudio_neon":       {"hdri": "neon_photostudio", "mood": "night_floodlit", "hdriOpts": {"desfoque": 0.15}, "dica": "use stage.addReflectiveFloor() como chão"},
    "cidade_dia":         {"hdri": "wide_street_01", "chao": "asphalt_02", "mood": "day_race", "chaoOpts": {"ladrilho": 4}},
    "cidade_nublada":     {"hdri": "potsdamer_platz", "chao": "asphalt_02", "mood": "rain_storm", "chaoOpts": {"ladrilho": 4}},
    "cidade_noite_chuva": {"hdri": "metro_noord", "chao": "asphalt_02", "mood": "rain_storm", "chaoOpts": {"ladrilho": 4, "cor": 0x888888}},
    "praca_noite":        {"hdri": "vignaioli_night", "chao": "floor_tiles_06", "mood": "night_floodlit", "chaoOpts": {"ladrilho": 2}},
    "rua_por_do_sol":     {"hdri": "venice_sunset", "chao": "large_grey_tiles", "mood": "sunset_callback", "chaoOpts": {"ladrilho": 2}},
    "campo_entardecer":   {"hdri": "lilienstein", "chao": "aerial_grass_rock", "mood": "sunset_callback", "chaoOpts": {"ladrilho": 6}},
    "floresta_neblina":   {"hdri": "misty_pines", "chao": "forrest_ground_01", "mood": "rain_storm", "chaoOpts": {"ladrilho": 3}},
    "noite_estrelada":    {"hdri": "moonless_golf", "chao": "aerial_grass_rock", "mood": "night_floodlit", "chaoOpts": {"ladrilho": 6}},
    "igreja":             {"hdri": "afrikaans_church_interior", "chao": "wood_floor", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 2}},
    "capela":             {"hdri": "white_chapel", "chao": "wood_floor", "mood": "garage_glossy", "chaoOpts": {"ladrilho": 2}},
}


def ler(p):
    return json.loads(p.read_text(encoding="utf-8"))


def main():
    man = ler(FERR / "manifesto.json") if (FERR / "manifesto.json").exists() else {}
    uso = {i["id"]: i for lista in man.values() for i in lista}

    cat = {"raiz": str(RAIZ), "url_base": "/__locais__", "hdri": [], "texturas": [], "modelos": [], "kits": {}, "locais": {}}
    for m in sorted((RAIZ / "hdri").glob("*/meta.json")):
        d = ler(m)
        cat["hdri"].append({"id": d["id"], "uso": uso.get(d["id"], {}).get("uso", ""), "mood": uso.get(d["id"], {}).get("mood"),
                            "caminho": f"hdri/{d['id']}/{d['arquivo']}", "previa": f"hdri/{d['id']}/previa.png",
                            "categorias": d["categorias"], "fonte": d["fonte"]})
    for m in sorted((RAIZ / "texturas").glob("*/meta.json")):
        d = ler(m)
        cat["texturas"].append({"id": d["id"], "uso": uso.get(d["id"], {}).get("uso", ""), "mapas": d["mapas"],
                                "tamanho_real_m": d.get("tamanho_real_m"), "fonte": d["fonte"]})
    for m in sorted((RAIZ / "modelos" / "polyhaven").glob("*/meta.json")):
        d = ler(m)
        cat["modelos"].append({"id": d["id"], "uso": uso.get(d["id"], {}).get("uso", ""),
                               "caminho": f"modelos/polyhaven/{d['id']}/{d['arquivo']}", "fonte": d["fonte"]})
    for kit in sorted((RAIZ / "modelos" / "kenney").glob("*")):
        if kit.is_dir():
            cat["kits"][kit.name] = {
                "licenca": "CC0 (Kenney)",
                "modelos": sorted(p.stem for p in kit.glob("*.glb")),
                "previas": f"modelos/kenney/{kit.name}/previas" if (kit / "previas").exists() else None,
            }
    ids_hdri = {h["id"] for h in cat["hdri"]}
    ids_tex = {t["id"] for t in cat["texturas"]}
    for nome, l in LOCAIS.items():
        if l["hdri"] in ids_hdri and (not l.get("chao") or l["chao"] in ids_tex):
            cat["locais"][nome] = l
        else:
            print(f"local {nome} ignorado: falta {l['hdri']} ou {l.get('chao')}")

    (RAIZ / "catalogo.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")

    # galeria.html: abrir no navegador para escolher céu e chão olhando as prévias
    e = html.escape
    cartoes = []
    for nome, l in cat["locais"].items():
        cartoes.append(f"<figure><img src='hdri/{l['hdri']}/previa.png' loading=lazy><figcaption><b>{e(nome)}</b><br>"
                       f"céu {e(l['hdri'])} · chão {e(l.get('chao') or '—')} · mood {e(l.get('mood') or '')}</figcaption></figure>")
    ceus = [f"<figure><img src='{h['previa']}' loading=lazy><figcaption><b>{e(h['id'])}</b><br>{e(h['uso'])}</figcaption></figure>" for h in cat["hdri"]]
    chaos = [f"<figure><img src='texturas/{t['id']}/{t['mapas'].get('cor', '')}' loading=lazy><figcaption><b>{e(t['id'])}</b><br>{e(t['uso'])}</figcaption></figure>" for t in cat["texturas"]]
    kits = []
    for k, v in cat["kits"].items():
        if v["previas"]:
            imgs = "".join(f"<figure class=p><img src='{v['previas']}/{e(m)}.png' loading=lazy><figcaption>{e(m)}</figcaption></figure>"
                           for m in v["modelos"] if (RAIZ / v["previas"] / f"{m}.png").exists())
            kits.append(f"<h3>{e(k)} ({len(v['modelos'])} modelos)</h3><div class=g>{imgs}</div>")
    pagina = f"""<!DOCTYPE html><html lang=pt-BR><meta charset=utf-8><title>Biblioteca de locais 3D</title>
<style>body{{font:14px system-ui;margin:24px;background:#14161b;color:#e8e8e8}}h2{{margin-top:40px}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}}
figure{{margin:0;background:#1f232b;border-radius:8px;overflow:hidden}}img{{width:100%;aspect-ratio:2/1;object-fit:cover;display:block}}
figure.p img{{aspect-ratio:1;object-fit:contain;background:#2a2f3a}}figcaption{{padding:8px 10px;color:#bbb}}b{{color:#fff}}</style>
<h1>Biblioteca de locais 3D</h1><p>Tudo CC0. Use com <code>montarLocal(stage, 'nome')</code> ou as funções de <code>locais.js</code>.</p>
<h2>Locais prontos</h2><div class=g>{''.join(cartoes)}</div>
<h2>Céus HDRI</h2><div class=g>{''.join(ceus)}</div>
<h2>Chãos e paredes</h2><div class=g>{''.join(chaos)}</div>
<h2>Kits de modelos (Kenney)</h2>{''.join(kits)}</html>"""
    (RAIZ / "galeria.html").write_text(pagina, encoding="utf-8")
    print(f"catalogo.json: {len(cat['hdri'])} céus, {len(cat['texturas'])} texturas, {len(cat['modelos'])} modelos, "
          f"{sum(len(v['modelos']) for v in cat['kits'].values())} peças de kits, {len(cat['locais'])} locais prontos")


if __name__ == "__main__":
    main()
