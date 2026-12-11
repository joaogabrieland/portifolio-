#!/usr/bin/env python3
"""
Migra os vídeos do Google Drive para o Bunny Stream e grava o ID de cada um
no campo "stream" de data/cases.json.

Uso (no terminal, na pasta do site):
  export BUNNY_LIBRARY_ID="123456"          # painel Bunny > Stream > sua biblioteca > API
  export BUNNY_API_KEY="chave-da-biblioteca" # mesma tela ("API Key" da biblioteca)
  python3 scripts/bunny-migrar.py --dry-run  # mostra o que vai fazer, sem enviar
  python3 scripts/bunny-migrar.py            # migra todos que ainda não têm "stream"
  python3 scripts/bunny-migrar.py --only hyrox,campanha-02   # só alguns ids

Retomável: salva o cases.json depois de cada vídeo. Se cair no meio, é só rodar de novo.
Os arquivos do Drive precisam estar como "qualquer pessoa com o link".
Sem dependências: só Python 3 padrão.
"""
import argparse, json, os, shutil, sys, tempfile, urllib.error, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASES = os.path.join(RAIZ, "data", "cases.json")
API = "https://video.bunnycdn.com/library/{lib}/videos"
DRIVE = "https://drive.usercontent.google.com/download?id={id}&export=download&confirm=t"


def baixar_drive(drive_id, destino):
    req = urllib.request.Request(DRIVE.format(id=drive_id), headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        tipo = r.headers.get("Content-Type", "")
        if "text/html" in tipo:
            raise RuntimeError("o Drive devolveu uma página, não o arquivo (confira se está público)")
        total = int(r.headers.get("Content-Length") or 0)
        feito = 0
        with open(destino, "wb") as f:
            while True:
                bloco = r.read(1024 * 1024)
                if not bloco:
                    break
                f.write(bloco)
                feito += len(bloco)
                if total:
                    print("\r   baixando %d%% (%d MB)" % (feito * 100 // total, feito // 1048576), end="", flush=True)
    print()
    return feito


def criar_video(lib, chave, titulo):
    corpo = json.dumps({"title": titulo}).encode()
    req = urllib.request.Request(API.format(lib=lib), data=corpo, method="POST",
                                 headers={"AccessKey": chave, "Content-Type": "application/json", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())["guid"]


def enviar(lib, chave, guid, caminho, tentativas=3):
    """Envia com até 3 tentativas (quedas de conexão em arquivos grandes)."""
    import time
    for n in range(1, tentativas + 1):
        try:
            return _enviar(lib, chave, guid, caminho)
        except urllib.error.HTTPError:
            raise
        except (OSError, urllib.error.URLError) as e:
            if n == tentativas:
                raise RuntimeError("envio falhou %d vezes: %s" % (n, e))
            print("   conexão caiu (%s), tentando de novo em %ds..." % (e, 10 * n), flush=True)
            time.sleep(10 * n)


def _enviar(lib, chave, guid, caminho):
    tamanho = os.path.getsize(caminho)
    with open(caminho, "rb") as f:
        req = urllib.request.Request(API.format(lib=lib) + "/" + guid, data=f, method="PUT",
                                     headers={"AccessKey": chave, "Content-Type": "application/octet-stream",
                                              "Content-Length": str(tamanho)})
        with urllib.request.urlopen(req, timeout=3600) as r:
            return r.status


def testar_chave(lib, chave):
    """Confere Library ID + API Key antes de baixar qualquer coisa."""
    req = urllib.request.Request(API.format(lib=lib) + "?page=1&itemsPerPage=1",
                                 headers={"AccessKey": chave, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30):
            print("Chave do Bunny ok (biblioteca %s).\n" % lib)
            return True
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            print("\nO Bunny recusou o Library ID ou a API Key (erro %d)." % e.code)
            print("Use os dois da MESMA biblioteca: Fluxo (Stream) > sua biblioteca > aba API.")
            print("A API Key certa é a da biblioteca, não a da conta (Account > API).")
        elif e.code == 404:
            print("\nLibrary ID %s não encontrado. Confira o número na aba API da biblioteca." % lib)
        else:
            print("\nErro %d ao falar com o Bunny." % e.code)
        return False
    except urllib.error.URLError as e:
        print("\nSem conexão com o Bunny:", e.reason)
        return False


def salvar(cases):
    tmp = CASES + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(cases, ensure_ascii=False, indent=2) + "\n")
    os.replace(tmp, CASES)


def main():
    ap = argparse.ArgumentParser(description="Drive -> Bunny Stream")
    ap.add_argument("--dry-run", action="store_true", help="só lista, não envia nada")
    ap.add_argument("--only", default="", help="ids separados por vírgula")
    a = ap.parse_args()

    with open(CASES, encoding="utf-8") as f:
        cases = json.load(f)
    so = set(x.strip() for x in a.only.split(",") if x.strip())
    fila = [c for c in cases if c.get("drive_id") and not c.get("stream") and (not so or c["id"] in so)]

    print("%d vídeo(s) para migrar." % len(fila))
    for c in fila:
        print(" -", c["id"], "| drive:", c["drive_id"])
    if a.dry_run or not fila:
        return

    lib, chave = os.environ.get("BUNNY_LIBRARY_ID"), os.environ.get("BUNNY_API_KEY")
    if not lib or not chave:
        print("Defina BUNNY_LIBRARY_ID e BUNNY_API_KEY antes (veja o topo do script).")
        sys.exit(2)

    if not lib.strip().isdigit():
        print("\nO Library ID é só número (ex.: 123456). Você colou: %s\n"
              "Ele fica na aba API da biblioteca, em 'ID da biblioteca de vídeos' (Video Library ID)." % lib)
        sys.exit(2)
    if not testar_chave(lib.strip(), chave.strip()):
        sys.exit(2)
    lib, chave = lib.strip(), chave.strip()

    pasta = tempfile.mkdtemp(prefix="bunny-")
    erros = []
    try:
        for i, c in enumerate(fila, 1):
            titulo = " — ".join(x for x in [c.get("cliente"), c.get("titulo")] if x) or c["id"]
            print("[%d/%d] %s" % (i, len(fila), titulo))
            arq = os.path.join(pasta, c["id"])
            try:
                mb = baixar_drive(c["drive_id"], arq) // 1048576
                guid = criar_video(lib, chave, titulo)
                print("   enviando %d MB para o Bunny..." % mb, flush=True)
                enviar(lib, chave, guid, arq)
                c["stream"] = guid
                salvar(cases)
                print("   ok ->", guid)
            except (OSError, urllib.error.URLError, RuntimeError, KeyError, ValueError) as e:
                erros.append((c["id"], str(e)))
                print("   ERRO:", e)
                if isinstance(e, urllib.error.HTTPError) and e.code in (401, 403):
                    print("   O Bunny recusou a chave: parando para não baixar o resto à toa.")
                    break
            finally:
                if os.path.exists(arq):
                    os.remove(arq)
    finally:
        shutil.rmtree(pasta, ignore_errors=True)

    print("\nPronto. %d ok, %d com erro." % (len(fila) - len(erros), len(erros)))
    for i, e in erros:
        print(" -", i, ":", e)
    if erros:
        print("Rode de novo depois de corrigir: só os que faltam serão enviados.")


if __name__ == "__main__":
    main()
