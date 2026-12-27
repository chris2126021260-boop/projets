#!/usr/bin/env python3
"""Joue le rôle du téléphone face à l'application en mode télé : essai-tele.py port [commande à lancer en vol…]. Relie, lance un vol, bouge le joystick."""
import base64, json, os, socket, struct, subprocess, sys, threading, time, urllib.request

H = f"127.0.0.1:{sys.argv[1]}"
infos = json.load(urllib.request.urlopen(f"http://{H}/infos", timeout=10))
s = socket.create_connection(H.split(":"), timeout=130)
s.sendall((f"GET /ws?r=m&c={infos['code']} HTTP/1.1\r\nHost: {H}\r\nOrigin: http://{H}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
           f"Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\n\r\n").encode())
f = s.makefile("rb")
assert b" 101 " in f.readline(), "liaison refusée"
while f.readline().strip():
    pass


un = threading.Lock()


def dire(*m):
    b, k = json.dumps(m).encode(), os.urandom(4)
    with un:
        s.sendall(bytes([129, 128 | len(b)]) + k + bytes(c ^ k[i & 3] for i, c in enumerate(b)))


def vivre():
    while True:
        dire("p")
        time.sleep(1)


threading.Thread(target=vivre, daemon=True).start()
vu = {}


def lire():
    a, n = f.read(2)
    n = struct.unpack(">H", f.read(2))[0] if n == 126 else struct.unpack(">Q", f.read(8))[0] if n == 127 else n
    m = json.loads(f.read(n))
    for e in m.get("d", []):
        vu[e[0]] = e[1:]
    return m


def attendre(quoi, test, duree=100, refaire=None):
    fin, encore = time.time() + duree, 0
    while not test():
        if time.time() > fin:
            for k, e in vu.items():
                print("  ", k, str(e)[:160])
            raise SystemExit("trop long : " + quoi)
        if refaire and time.time() > encore:
            encore = time.time() + 2
            refaire()
        lire()
    print("ok :", quoi, flush=True)


attendre("menu reçu de la télé", lambda: "volet" in vu and "data-av" in vu["volet"][2] and vu["menu"][0] == 0)
dire("c", "menu", "#voler")
debut = time.time()  # la machine d'essai va parfois deux fois moins vite : on laisse du temps, mais on signale la lenteur
attendre("vol lancé depuis le téléphone", lambda: vu.get("hud", [1])[0] == 0 and "data-a" in vu["cmd"][2], 200)
mis = round(time.time() - debut)
print(f"vol prêt en {mis} s", flush=True)
if mis > 100:
    print(f"::warning::mode télé : le vol a mis {mis} s à démarrer", flush=True)
attendre("manette des gaz", lambda: "gaz" in vu and vu["gaz"][1] not in ("", "0", "0 %"), 90, lambda: dire("g", 0.3))
dire("j", 0.5, 0.5, 0)
time.sleep(3)
if sys.argv[2:]:
    subprocess.run(" ".join(sys.argv[2:]), shell=True, check=True)
