"""QA obrigatório antes do render final: acha carro atravessando carro.

Percorre a cena inteira (passo de 0,05 s) chamando window.renderAt(t) e lê window.__overlap,
que o renderMain do template preenche quando dois carros visíveis ficam perto demais
(|dx| < 2.1 m e |dz| < 4.7 m: um F1 tem ~1,9 m de largura e ~4,6 m de comprimento).

Uso: python qa_overlap.py scene.html --duration 115.6 [--step 0.05]
Sai com código 1 e lista os trechos se achar sobreposição. Corrija o plano e rode de novo até sair "OK".
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import render_hybrid_short as R  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--step", type=float, default=0.05)
    a = ap.parse_args()
    proc, cdp, prof = R.launch_scene(str(Path(a.html).resolve()), 270, 480)
    hits = []
    try:
        has = cdp.call("Runtime.evaluate", {"expression": f"(window.renderAt({min(3.0, a.duration):.2f}), '__overlap' in window)", "returnByValue": True})
        if not has.get("result", {}).get("value"):
            print("AVISO: a cena não define window.__overlap (copie o bloco de checagem do renderMain do template)")
        n = int(a.duration / a.step) + 1
        for i in range(n):
            t = i * a.step
            res = cdp.call("Runtime.evaluate", {"expression": f"(window.renderAt({t:.4f}), window.__overlap || null)", "returnByValue": True})
            v = res.get("result", {}).get("value")
            if v:
                hits.append((round(t, 2), v))
    finally:
        cdp.close(); proc.terminate()
    if not hits:
        print("OK: nenhum carro atravessando outro")
        return
    # agrupa em trechos contínuos
    groups, cur = [], [hits[0]]
    for h in hits[1:]:
        if h[0] - cur[-1][0] <= a.step * 1.5 and h[1].split()[0] == cur[-1][1].split()[0]:
            cur.append(h)
        else:
            groups.append(cur); cur = [h]
    groups.append(cur)
    print(f"ERRO: {len(groups)} trecho(s) com carros sobrepostos (tempo do vídeo, com a capa):")
    for g in groups:
        print(f"  {g[0][0]:7.2f}s - {g[-1][0]:7.2f}s  {g[0][1]}")
    sys.exit(1)


if __name__ == "__main__":
    main()
