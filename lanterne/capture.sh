#!/bin/bash
# Essai sur émulateur Android TV : navigation à la télécommande et captures.
set -x
mkdir -p captures
snap() { sleep 2; adb exec-out screencap -p > "captures/$1.png"; }
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 0.6; done; }
adb install -r lanterne.apk || exit 1
adb logcat -c
adb shell am start -W -n fr.lanterne.tv/.HomeActivity
sleep 8
snap 1-accueil
key DPAD_RIGHT DPAD_RIGHT; snap 2-droite
key DPAD_DOWN; snap 3-raccourcis
key DPAD_DOWN; snap 4-applis
key MENU; snap 5-options
key DPAD_DOWN DPAD_CENTER; snap 6-favori
key BACK DPAD_UP; snap 7-barre
key DPAD_CENTER; sleep 3; snap 8-defaut
adb shell input tap 445 430; snap 9-choix
adb shell input tap 864 509
sleep 3; snap 10-apres
{ adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
  adb shell cmd package query-activities -a android.intent.action.MAIN -c android.intent.category.HOME | grep -E "priority|packageName"
} > captures/accueil.txt 2>&1
adb shell settings put secure enabled_accessibility_services fr.lanterne.tv/fr.lanterne.tv.HomeKeyService
adb shell settings put secure accessibility_enabled 1
sleep 3
adb shell am start -a android.settings.SETTINGS; sleep 3
# de vrais événements clavier : ceux de "input keyevent" contournent les services d'accessibilité
# télécommande virtuelle : "AC Home" (0x0223) sur la page Consumer
cat > /tmp/accueil.json <<'J'
{"id":1,"command":"register","name":"Telecommande","vid":6353,"pid":11328,"descriptor":[5,12,9,1,161,1,133,1,25,0,42,255,3,21,0,38,255,3,117,16,149,1,129,0,192]}
{"id":1,"command":"delay","duration":2500}
{"id":1,"command":"report","report":[1,35,2]}
{"id":1,"command":"delay","duration":120}
{"id":1,"command":"report","report":[1,0,0]}
{"id":1,"command":"delay","duration":1500}
J
adb push /tmp/accueil.json /data/local/tmp/accueil.json
press() {
  adb logcat -c
  adb shell hid /data/local/tmp/accueil.json 2>&1 | tail -3 | tee -a captures/accueil.txt
  sleep 4
  { echo "== $1 ($(adb shell cat /proc/uptime))"
    adb shell dumpsys activity activities | grep -i resumed
    adb logcat -d | grep -E "ActivityTaskManager: START|Lanterne" | tail -5; } | tee -a captures/accueil.txt
}
press "avec le service"
adb shell settings put secure enabled_accessibility_services '""'; sleep 2
adb shell am start -a android.settings.SETTINGS; sleep 3
press "sans le service"
adb shell settings put secure enabled_accessibility_services fr.lanterne.tv/fr.lanterne.tv.HomeKeyService; sleep 2
press "service remis"
adb shell dumpsys accessibility | grep -iE "Bound|Enabled services" | tee -a captures/accueil.txt
snap 11-home
adb shell dumpsys activity activities | grep -i -m1 resumed | tee -a captures/accueil.txt
adb shell dumpsys meminfo fr.lanterne.tv | grep -E "TOTAL" | head -2 | tee captures/memoire.txt
adb logcat -d -b crash > captures/crash.txt
adb shell pidof fr.lanterne.tv || exit 1
! grep -q fr.lanterne.tv captures/crash.txt
