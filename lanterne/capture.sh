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
adb root; sleep 3; adb wait-for-device
adb shell getevent -lp > captures/clavier.txt 2>&1
press() {
  adb logcat -c
  d=$(adb shell getevent -pl | awk '/add device/{d=$4} /AT Translated/{print d}' | tr -d '\r')
  adb shell "sendevent $d 1 172 1; sendevent $d 0 0 0; sleep 0.1; sendevent $d 1 172 0; sendevent $d 0 0 0"
  sleep 4
  { echo "== $1 ($d, $(adb shell cat /proc/uptime))"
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
