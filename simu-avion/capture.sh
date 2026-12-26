#!/bin/bash
# Essai sur émulateur : lance un vol, prend des captures, mesure la mémoire. Échoue si le vol ne démarre pas.
mkdir -p captures
adb install -r plein-ciel.apk || exit 1
P=fr.pleinciel.app
vol() { # nom, réglages JSON
  adb shell am force-stop $P; adb logcat -c
  adb shell "am start -W -n $P/.MainActivity --es essai '$2'"
  for i in $(seq 40); do sleep 3; adb logcat -d -s PleinCiel | grep -q "ESSAI en vol" && break; done
  sleep 14; adb exec-out screencap -p > "captures/$1.png"
  { echo "== $1"; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:|Graphics|Native Heap"; adb shell ps -A -o NAME,RSS | grep -iE "pleinciel|sandboxed"; for q in $(adb shell ps -A -o PID,NAME | grep -i sandboxed_process | awk '{print $1}'); do adb shell dumpsys meminfo $q | grep -E "TOTAL PSS"; done; } | tee -a captures/memoire.txt
  adb logcat -d -s PleinCiel | tail -40 | tee "captures/$1.txt"
  grep -q "ESSAI en vol" "captures/$1.txt" || { echo "== $1 : pas de vol, journal des plantages"; adb shell dumpsys activity exit-info $P | head -40; adb logcat -d -b system,events -t 6000 | grep -iE "pleinciel|webview" | grep -iE "kill|died|crash|anr|exit|force|package|finish|destroy" | tail -40; adb logcat -d -b crash,main -t 4000 | grep -iE "FATAL|SIGSEGV|SIGABRT|lowmemorykiller|Render process|has died|Killing|backtrace|#0[0-9]" | tail -40; return 1; }
}
# sur un appareil tout neuf, les services Google redémarrent peu après l'allumage et Android ferme alors les applications
# qui utilisent leurs polices (la WebView le fait) : dans ce seul cas, on le signale et on refait l'essai une fois
essai() {
  vol "$@" && return 0
  adb shell dumpsys activity exit-info $P | grep -q "FontsProvider in dying proc" || return 1
  echo "::warning::$1 : application fermée par le redémarrage des services Google, essai refait"
  sleep 20; vol "$@"
}
essai cdg '{"ap":"LFPG","dep":"finale","av":"a388","cie":"Air France","q":1,"vue":"poursuite"}'; A=$?
essai reunion '{"ap":"FMEE","dep":"piste","av":"b789","cie":"Air Austral","q":0,"vue":"cockpit"}'; B=$?
# mode télé : l'application sert le jeu, l'essai joue le rôle du téléphone
tele() {
  adb shell am force-stop $P; adb logcat -c
  adb shell am start -W -n $P/.MainActivity --ez tele true
  for i in $(seq 20); do sleep 2; Q=$(adb logcat -d -s PleinCiel | grep -o "serveur local, port [0-9]*" | grep -o "[0-9]*$" | tail -1); [ -n "$Q" ] && break; done
  [ -n "$Q" ] || { adb logcat -d -s PleinCiel AndroidRuntime | tail -30; return 1; }
  sleep 15; adb exec-out screencap -p > captures/tele-qr.png
  adb forward tcp:18080 tcp:$Q && timeout 200 python3 outils/essai-tele.py 18080 "adb exec-out screencap -p > captures/tele-vol.png"; local r=$?
  adb logcat -d -s PleinCiel | tail -15; return $r
}
essaiTele() { tele || { adb shell dumpsys activity exit-info $P | grep -q "FontsProvider in dying proc" && echo "::warning::télé : services Google redémarrés, essai refait" && sleep 20 && tele; }; }
essaiTele; C=$?
[ -n "$GITHUB_ACTIONS" ] && echo "::notice title=Memoire Android::$(tr '\n' ';' < captures/memoire.txt | tr -s ' ')"
exit $((A + B + C))
