#!/bin/bash
# Essai sur émulateur : lance un vol, prend des captures, mesure la mémoire. Échoue si le vol ne démarre pas.
mkdir -p captures
# si l'appareil simulé s'arrête, chaque commande échoue vite au lieu d'attendre jusqu'à la limite de l'essai
adb() { timeout -k 5 $([ "$1" = install ] && echo 400 || echo 60) "$(type -P adb)" "$@"; }
vivant() { adb shell true || { hote; echo "::error::l'appareil simulé ne répond plus"; exit 1; }; }
# mémoire du PC et de l'appareil simulé : sépare une panne du jeu d'une panne de l'émulateur
hote() { echo "PC : $(free -m | awk '/Mem/{print $3" Mo pris, "$7" Mo libres"}'), émulateur : $(ps -eo rss,comm | awk '/qemu/{s+=$1}END{print int(s/1024)}') Mo"; sudo -n dmesg 2>/dev/null | grep -iE "out of memory|oom-kill|segfault|qemu" | tail -5; }
adb install -r plein-ciel.apk || exit 1
P=fr.pleinciel.app
adb shell settings put secure immersive_mode_confirmations confirmed # pas de bulle d'aide sur les captures
adb shell settings put global hide_error_dialogs 1 # ni de message sur une autre application
# le projecteur ouvre seulement une page web : Chrome, sur le PC, joue son navigateur
page() {
  vivant; rm -f captures/vole; adb shell am force-stop $P; adb logcat -c; adb shell am start -W -n $P/.MainActivity --ez projeter true
  for i in $(seq 20); do sleep 2; Q=$(adb logcat -d -s PleinCiel | grep -o "serveur local, port [0-9]*" | grep -o "[0-9]*$" | tail -1); [ -n "$Q" ] && break; done
  sleep 3; adb exec-out screencap -p > captures/page-adresse.png; adb forward tcp:18080 tcp:$Q
  timeout 420 python3 outils/essai-page.py 18080 captures & local e=$!
  sleep 8; timeout 330 python3 outils/essai-tele.py 18080 "adb exec-out screencap -p > captures/page-telephone.png; touch captures/vole; sleep 45"; local r=$?
  touch captures/vole; wait $e || r=1; adb logcat -d -s PleinCiel AndroidRuntime | tail -15; return $r
}
if [ "$1" = page ]; then # essai à part, le premier : son résultat se voit sans attendre les autres
  pip install -q --break-system-packages playwright 2>/dev/null; page; G=$?
  if [ $G != 0 ]; then # voir « essai » plus bas : Android tout neuf ferme parfois l'application
    adb shell dumpsys activity exit-info $P | head -20
    adb shell dumpsys activity exit-info $P | grep -q "FontsProvider in dying proc" && echo "::warning::page : services Google redémarrés, essai refait" && sleep 20 && { page; G=$?; }
  fi
  rm -f captures/vole; exit $G
fi
vol() { # nom, réglages JSON
  vivant
  adb shell am force-stop $P; adb logcat -c
  adb shell "am start -W -n $P/.MainActivity --es essai '$2'"
  for i in $(seq 60); do sleep 3; adb logcat -d -s PleinCiel | grep -q "ESSAI en vol" && break; done
  echo "$1 : attente du vol $((i * 3)) s"; hote; sleep 14; adb exec-out screencap -p > "captures/$1.png"
  { echo "== $1"; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:|Graphics|Native Heap"; adb shell ps -A -o NAME,RSS | grep -iE "pleinciel|sandboxed"; } | tee -a captures/memoire.txt
  adb logcat -d -s PleinCiel | tail -40 | tee "captures/$1.txt"
  # (pas de dumpsys sur le processus d'affichage : son bac à sable refuse l'appel et Android le ferme)
  adb logcat -d -s PleinCiel | grep -m3 "Uncaught" && { echo "== $1 : erreur du jeu"; return 1; }
  adb logcat -d -s PleinCiel | grep -q "ESSAI en vol" || { echo "== $1 : pas de vol, journal des plantages"; adb shell dumpsys activity exit-info $P | head -40; adb logcat -d -b system,events -t 6000 | grep -iE "pleinciel|webview" | grep -iE "kill|died|crash|anr|exit|force|package|finish|destroy" | tail -40; adb logcat -d -b crash,main -t 4000 | grep -iE "FATAL|SIGSEGV|SIGABRT|lowmemorykiller|Render process|has died|Killing|backtrace|#0[0-9]" | tail -40; return 1; }
}
# sur un appareil tout neuf, les services Google redémarrent peu après l'allumage et Android ferme alors les applications
# qui utilisent leurs polices (la WebView le fait) : dans ce seul cas, on le signale et on refait l'essai une fois
essai() {
  vol "$@" && return 0
  adb shell dumpsys activity exit-info $P | grep -q "FontsProvider in dying proc" || return 1
  echo "::warning::$1 : application fermée par le redémarrage des services Google, essai refait"
  sleep 20; vol "$@"
}
# le moteur du jeu est arrêté de force pendant une balade, comme quand Android manque de mémoire :
# l'application doit rester ouverte et proposer de reprendre
relance() {
  vivant; adb root; sleep 5; timeout 60 "$(type -P adb)" wait-for-device
  local a=$(adb shell pidof $P | tr -d '\r'); adb logcat -c
  adb shell "ps -A -o PID,NAME | grep webview | grep sandboxed | while read p n; do kill -9 \$p; done"
  for i in $(seq 30); do sleep 2; adb logcat -d -s PleinCiel | grep -q "relance après un arrêt" && break; done
  sleep 3; adb exec-out screencap -p > captures/relance.png; adb logcat -d -s PleinCiel | tail -15
  [ -n "$a" ] && [ "$a" = "$(adb shell pidof $P | tr -d '\r')" ] || { echo "relance : l'application s'est fermée"; return 1; }
  adb logcat -d -s PleinCiel | grep -q "relance après un arrêt.*balade à reprendre" || { echo "relance : pas de reprise proposée"; return 1; }
  echo "relance : ok"
}
# balade : une rue, puis l'intérieur d'un terminal ; à part, pour que son résultat ne dépende pas des autres essais
if [ "$1" = balade ]; then
  essai rue '{"q":1,"h":14,"bal_":[48.0772,7.3577,"Colmar"]}'; V=$?
  essai terminal '{"q":1,"h":14,"ap":"FMEE","bal_":[0,0,"",false,"FMEE"]}'; W=$?
  relance; X=$?
  hote; exit $((V + W + X))
fi
essai cdg '{"ap":"LFPG","dep":"finale","av":"a388","cie":"Air France","q":1,"vue":"poursuite"}'; A=$?
essai reunion '{"ap":"FMEE","dep":"piste","av":"b789","cie":"Air Austral","q":0,"vue":"cockpit"}'; B=$?
# mode télé : l'application sert le jeu, l'essai joue le rôle du téléphone
tele() { # nom, réglage de lancement
  adb shell am force-stop $P; adb logcat -c
  adb shell am start -W -n $P/.MainActivity --ez $2 true
  for i in $(seq 20); do sleep 2; Q=$(adb logcat -d -s PleinCiel | grep -o "serveur local, port [0-9]*" | grep -o "[0-9]*$" | tail -1); [ -n "$Q" ] && break; done
  [ -n "$Q" ] || { adb logcat -d -s PleinCiel AndroidRuntime | tail -30; return 1; }
  sleep 15; adb exec-out screencap -p > "captures/$1-debut.png"
  adb forward tcp:18080 tcp:$Q && timeout 330 python3 outils/essai-tele.py 18080 "adb exec-out screencap -p > captures/$1-vol.png"; local r=$?
  adb logcat -d -s PleinCiel | tail -15; return $r
}
essaiTele() { tele "$@" || { adb shell dumpsys activity exit-info $P | grep -q "FontsProvider in dying proc" && echo "::warning::télé : services Google redémarrés, essai refait" && sleep 20 && tele "$@"; }; }
essaiTele tele tele; C=$?
# écran relié au téléphone, simulé par Android : le jeu doit s'y ouvrir tout seul
relie() { adb logcat -d -s PleinCiel | grep -c "jeu sur l'écran relié"; }
adb shell settings put global overlay_display_devices 1280x720/213; sleep 3
essaiTele projecteur projeter && [ "$(relie)" -ge 1 ]; D=$?
# l'écran se coupe puis revient : la partie est gardée
adb shell settings delete global overlay_display_devices; sleep 5; adb exec-out screencap -p > captures/projecteur-coupe.png
adb shell settings put global overlay_display_devices 1280x720/213; sleep 6; adb exec-out screencap -p > captures/projecteur-retour.png
[ "$(relie)" -ge 2 ] || { echo "écran non repris"; D=1; }
adb logcat -d -s PleinCiel AndroidRuntime | tail -8; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS"
# liaison directe, comme en scannant le QR code du projecteur. Le PC (10.0.2.2) joue le projecteur.
adb shell settings delete global overlay_display_devices; pip install -q --break-system-packages av pillow 2>/dev/null
direct() {
  rm -f captures/coupe; adb shell am force-stop $P; adb logcat -c
  timeout 420 python3 outils/essai-ecran.py recoit 18095 ABCD2345 captures & local e=$!
  sleep 1; adb shell "am start -W -a android.intent.action.VIEW -d 'pleinciel://ecran?h=10.0.2.2&p=18095&c=ABCD2345'"
  for i in $(seq 20); do sleep 2; Q=$(adb logcat -d -s PleinCiel | grep -o "serveur local, port [0-9]*" | grep -o "[0-9]*$" | tail -1); [ -n "$Q" ] && break; done
  sleep 10; adb forward tcp:18080 tcp:$Q && timeout 330 python3 outils/essai-tele.py 18080 "adb exec-out screencap -p > captures/direct-telephone.png; touch captures/coupe"; local r=$?
  touch captures/coupe; wait $e || r=1
  adb logcat -d -s PleinCiel | grep -q "télécommande affichée" || { echo "boutons absents du téléphone"; r=1; }
  adb logcat -d -s PleinCiel AndroidRuntime | tail -15; return $r
}
# l'application du projecteur reçoit ce que le téléphone vient d'envoyer
ecran() {
  local E=fr.pleinciel.ecran; adb install -r plein-ciel-ecran.apk || return 1
  adb shell am force-stop $P; adb logcat -c; adb shell am start -W -n $E/.EcranActivity; sleep 5
  adb exec-out screencap -p > captures/ecran-qr.png
  local l=$(adb logcat -d -s PleinCielEcran | grep -o "port [0-9]* code [A-Z0-9]*" | tail -1); set -- $l
  adb forward tcp:18096 tcp:$2 && timeout 120 python3 outils/essai-ecran.py envoie 18096 $4 captures "adb exec-out screencap -p > captures/ecran-image.png; adb shell dumpsys meminfo $E | grep 'TOTAL PSS'"; local r=$?
  adb logcat -d -s PleinCielEcran AndroidRuntime | tail -15
  adb logcat -d -s PleinCielEcran | grep -q "images affichées" || r=1; return $r
}
direct && ecran; F=$?; rm -f captures/coupe captures/flux.pickle
# petites images dans le journal, pour vérifier d'un coup d'œil
python3 - <<'PY'
import base64, glob, io
from PIL import Image
for f in sorted(glob.glob("captures/tele-*.png") + glob.glob("captures/projecteur-*.png") + glob.glob("captures/direct-*.png") + glob.glob("captures/ecran-*.png") + glob.glob("captures/page-*.png")):
    i = Image.open(f).convert("RGB")
    i.thumbnail((720, 720))
    b = io.BytesIO()
    i.save(b, "JPEG", quality=60)
    print("IMAGE", f, base64.b64encode(b.getvalue()).decode())
PY
[ -n "$GITHUB_ACTIONS" ] && echo "::notice title=Memoire Android::$(tr '\n' ';' < captures/memoire.txt | tr -s ' ')"
exit $((A + B + C + D + F))
