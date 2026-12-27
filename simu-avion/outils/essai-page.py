#!/usr/bin/env python3
"""Joue le navigateur du projecteur : essai-page.py port dossier. Ouvre la page servie par le téléphone, attend le vol
(fichier dossier/vole), vérifie l'image et le son, ferme la page puis la rouvre pour voir si la partie revient."""
import os, sys, time
from playwright.sync_api import sync_playwright

port, dossier = sys.argv[1], sys.argv[2]


def suivre(p, quoi, test, duree):
    fin = time.time() + duree
    while True:
        s = p.evaluate("({...stats,large:document.querySelector('video').videoWidth,t:document.querySelector('video').currentTime,mot:document.getElementById('mot').textContent})")
        if test(s):
            print("ok :", quoi, s, flush=True)
            return s
        if time.time() > fin:
            p.screenshot(path=dossier + "/page-echec.png")
            raise SystemExit(f"trop long : {quoi} {s}")
        time.sleep(0.5)


with sync_playwright() as w:
    b = w.chromium.launch(channel="chrome", args=["--no-sandbox"])

    def ouvrir():
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.on("console", lambda m: print("page :", m.text, flush=True))
        p.goto(f"http://127.0.0.1:{port}/v")
        p.keyboard.press("Enter")
        return p

    p = ouvrir()
    suivre(p, "image reçue", lambda s: s["images"] > 5 and s["large"] == 1280, 60)
    suivre(p, "vol lancé", lambda s: os.path.exists(dossier + "/vole"), 300)
    a = suivre(p, "son reçu", lambda s: s["son"] > 20, 30)
    time.sleep(8)
    c = suivre(p, "image qui avance", lambda s: s["t"] > a["t"] + 4 and s["images"] > a["images"] + 20, 30)
    assert p.evaluate("[...document.querySelectorAll('button,a,input')].length") == 0, "boutons sur le projecteur"
    p.screenshot(path=dossier + "/page-vol.png")
    p.close()
    time.sleep(4)
    p = ouvrir()
    suivre(p, "page rouverte, image revenue", lambda s: s["images"] > 10 and s["large"] == 1280, 60)
    time.sleep(3)
    p.screenshot(path=dossier + "/page-retour.png")
    b.close()
