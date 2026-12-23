"""Baixa céus HDRI, texturas PBR e modelos do Poly Haven (licença CC0) para a biblioteca de locais.

Uso:
  python baixar_polyhaven.py manifesto            # baixa tudo do manifesto.json
  python baixar_polyhaven.py hdri garage 2k       # baixa um item avulso
  python baixar_polyhaven.py textura asphalt_02 2k
  python baixar_polyhaven.py modelo Barrel_01 1k
  python baixar_polyhaven.py buscar hdri garagem  # procura no catálogo (nome, tags, categorias)

Depois de baixar, roda catalogo.py para atualizar catalogo.json.
"""
import hashlib
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
API = "https://api.polyhaven.com"
UA = {"User-Agent": "biblioteca-locais/1.0"}
TIPO_API = {"hdri": "hdris", "textura": "textures", "modelo": "models"}


def pegar_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def baixar(url, destino, md5=None):
    destino.parent.mkdir(parents=True, exist_ok=True)
    if destino.exists() and (md5 is None or hashlib.md5(destino.read_bytes()).hexdigest() == md5):
        return False
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                dados = r.read()
            if md5 and hashlib.md5(dados).hexdigest() != md5:
                raise IOError("md5 não confere")
            destino.write_bytes(dados)
            return True
        except Exception as e:  # rede instável: tenta de novo
            if tentativa == 2:
                raise
            print(f"   nova tentativa ({e})")
            time.sleep(3)


def info(asset_id):
    return pegar_json(f"{API}/info/{urllib.parse.quote(asset_id)}")


def salvar_meta(pasta, asset_id, tipo, extra):
    i = info(asset_id)
    meta = {
        "id": asset_id,
        "tipo": tipo,
        "nome": i.get("name", asset_id),
        "categorias": i.get("categories", []),
        "tags": i.get("tags", []),
        "autores": list(i.get("authors", {}).keys()),
        "licenca": "CC0 (Poly Haven)",
        "fonte": f"https://polyhaven.com/a/{asset_id}",
        **extra,
    }
    (pasta / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")


def hdri(asset_id, res="2k"):
    f = pegar_json(f"{API}/files/{asset_id}")
    pasta = RAIZ / "hdri" / asset_id
    h = f["hdri"][res]["hdr"]
    novo = baixar(h["url"], pasta / f"{asset_id}_{res}.hdr", h["md5"])
    # prévia leve (miniatura de 640x320) para escolher sem abrir o HDR
    baixar(f"https://cdn.polyhaven.com/asset_img/thumbs/{asset_id}.png?width=640&height=320", pasta / "previa.png")
    salvar_meta(pasta, asset_id, "hdri", {"arquivo": f"{asset_id}_{res}.hdr", "resolucao": res})
    print(f"  hdri {asset_id} {'baixado' if novo else 'já existia'}")


MAPAS = {"Diffuse": "cor", "nor_gl": "normal", "Rough": "rugosidade", "AO": "ao", "arm": "arm"}


def textura(asset_id, res="2k"):
    f = pegar_json(f"{API}/files/{asset_id}")
    pasta = RAIZ / "texturas" / asset_id
    arquivos = {}
    for chave, nome in MAPAS.items():
        if chave in f and res in f[chave] and "jpg" in f[chave][res]:
            j = f[chave][res]["jpg"]
            arq = f"{nome}_{res}.jpg"
            baixar(j["url"], pasta / arq, j["md5"])
            arquivos[nome] = arq
    salvar_meta(pasta, asset_id, "textura", {"mapas": arquivos, "resolucao": res,
                                              "tamanho_real_m": info(asset_id).get("dimensions")})
    print(f"  textura {asset_id}: {', '.join(arquivos)}")


LIMITE_MODELO_MB = 60  # malhas maiores (árvores escaneadas chegam a 900 MB) travam o navegador


def modelo(asset_id, res="1k"):
    f = pegar_json(f"{API}/files/{asset_id}")
    total = f["gltf"][res]["gltf"]["size"] + sum(i["size"] for i in f["gltf"][res]["gltf"].get("include", {}).values())
    if total > LIMITE_MODELO_MB * 1e6:
        raise ValueError(f"{total / 1e6:.0f} MB, acima do limite de {LIMITE_MODELO_MB} MB; use um kit low-poly do Kenney")
    pasta = RAIZ / "modelos" / "polyhaven" / asset_id
    g = f["gltf"][res]["gltf"]
    nome = Path(urllib.parse.urlparse(g["url"]).path).name
    baixar(g["url"], pasta / nome, g["md5"])
    for rel, item in g.get("include", {}).items():
        baixar(item["url"], pasta / rel, item.get("md5"))
    salvar_meta(pasta, asset_id, "modelo", {"arquivo": nome, "resolucao": res})
    print(f"  modelo {asset_id} -> {nome}")


FUNCOES = {"hdri": hdri, "textura": textura, "modelo": modelo}


def buscar(tipo, termo):
    d = pegar_json(f"{API}/assets?t={TIPO_API[tipo]}")
    termo = termo.lower()
    achados = []
    for k, a in d.items():
        texto = " ".join([k, a.get("name", "")] + a.get("tags", []) + a.get("categories", [])).lower()
        if termo in texto:
            achados.append((a.get("download_count", 0), k, a.get("name", "")))
    for n, k, nome in sorted(achados, reverse=True)[:40]:
        print(f"{k:45s} {nome}  ({n} downloads)")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return
    cmd = sys.argv[1]
    if cmd == "manifesto":
        man = json.loads((RAIZ / "ferramentas" / "manifesto.json").read_text(encoding="utf-8"))
        falhas = []
        for tipo, itens in man.items():
            if tipo not in FUNCOES:
                continue
            print(f"== {tipo} ({len(itens)})")
            for item in itens:
                try:
                    FUNCOES[tipo](item["id"], item.get("res", "2k" if tipo != "modelo" else "1k"))
                except Exception as e:
                    falhas.append(f"{tipo} {item['id']}: {e}")
                    print(f"  FALHOU {item['id']}: {e}")
        print("\nFalhas:" if falhas else "\nTudo baixado.", *falhas, sep="\n")
    elif cmd == "buscar":
        buscar(sys.argv[2], " ".join(sys.argv[3:]))
    elif cmd in FUNCOES:
        FUNCOES[cmd](sys.argv[2], *(sys.argv[3:4]))
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
