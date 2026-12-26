#!/usr/bin/env python3
"""Essais de la liaison directe avec le projecteur.
essai-ecran.py recoit port code dossier : joue le projecteur, enregistre l'image et le son envoyés par le téléphone,
    coupe la liaison quand le fichier dossier/coupe apparaît, et vérifie que le téléphone revient tout seul.
essai-ecran.py envoie port code dossier commande : joue le téléphone, renvoie l'enregistrement au projecteur."""
import array, os, pickle, socket, struct, subprocess, sys, threading, time

mode, port, code, dossier = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
FLUX, COUPE = dossier + "/flux.pickle", dossier + "/coupe"


def cle(c):
    """Vrai si l'image se suffit à elle-même (NAL de type 5)."""
    i = c.find(b"\0\0\1")
    while i >= 0:
        if c[i + 3] & 31 == 5:
            return True
        i = c.find(b"\0\0\1", i + 3)
    return False


def lire(f, n):
    b = f.read(n)
    if len(b) < n:
        raise EOFError("liaison coupée par le téléphone")
    return b


def accueillir(e, delai):
    e.settimeout(delai)
    s, _ = e.accept()
    s.settimeout(60)
    f = s.makefile("rb")
    l = f.readline().decode().strip()
    assert l == "PLEINCIEL " + code, l
    s.sendall(b"OK\n")

    def vie():
        try:
            while True:
                s.sendall(b"\1")
                time.sleep(1)
        except OSError:
            pass

    threading.Thread(target=vie, daemon=True).start()
    return s, f


def message(f):
    t, n = struct.unpack(">BI", lire(f, 5))
    return t, lire(f, n)


if mode == "recoit":
    e = socket.create_server(("0.0.0.0", port))
    s, f = accueillir(e, 180)
    print("ok : le téléphone s'est présenté", flush=True)
    tout, fin, hz, crete = [], None, 0, 0
    while fin is None or time.time() < fin:
        t, c = message(f)
        tout.append((time.time(), t, c))
        if t == 3:
            hz = struct.unpack(">I", c)[0]
        if t == 2:
            crete = max(crete, max(map(abs, array.array("h", c)), default=0))
        if fin is None and os.path.exists(COUPE):
            fin = time.time() + 8
    pickle.dump(tout, open(FLUX, "wb"))
    im = [m for m in tout if m[1] == 1]
    recent = [m for m in im if m[0] > tout[-1][0] - 8]
    print(f"ok : {len(im)} images, {len(recent) / 8:.0f} par seconde en vol, {sum(len(m[2]) for m in recent) / 8 / 125000:.1f} Mbit/s, son {hz} Hz, crête {crete}", flush=True)
    assert len(recent) > 8 and hz and crete > 300, "image ou son manquant"
    import av

    d = av.CodecContext.create("h264", "r")
    conf = next(c for _, t, c in tout if t == 0)[4:]
    k = max(i for i, m in enumerate(tout) if m[1] == 1 and cle(m[2]))
    suite = [m[2] for m in tout[k:] if m[1] == 1]
    suite[0] = conf + suite[0]
    vues = [v for c in suite for v in d.decode(av.Packet(c))] + d.decode(None)
    vues[-1].to_image().save(dossier + "/direct-envoye.png")
    s.shutdown(socket.SHUT_RDWR)
    s.close()
    t0 = time.time()
    s, f = accueillir(e, 30)
    vu = set()
    while not {0, 1} <= vu:
        vu.add(message(f)[0])
    print(f"ok : liaison coupée puis reprise en {time.time() - t0:.0f} s", flush=True)
else:
    tout = pickle.load(open(FLUX, "rb"))
    fin = tout[-1][0]
    k = max(i for i, m in enumerate(tout) if m[1] == 1 and cle(m[2]) and m[0] < fin - 5)
    s = socket.create_connection(("127.0.0.1", port), timeout=20)
    s.sendall(b"PLEINCIEL " + code.encode() + b"\n")
    assert s.recv(3) == b"OK\n", "refusé"
    debut = [m for m in tout[:k] if m[1] in (0, 3)]
    for t, c in {m[1]: m[2] for m in debut}.items():
        s.sendall(struct.pack(">BI", t, len(c)) + c)
    for tour in range(3):
        t0 = time.time()
        for quand, t, c in tout[k:]:
            if quand - tout[k][0] > 30:  # un émulateur lent espace les images clés : le passage resterait trop long
                break
            time.sleep(max(0, quand - tout[k][0] - (time.time() - t0)))
            s.sendall(struct.pack(">BI", t, len(c)) + c)
        if tour == 1:
            subprocess.run(" ".join(sys.argv[5:]), shell=True, check=True)
    print("ok : enregistrement renvoyé au projecteur", flush=True)
