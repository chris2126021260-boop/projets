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
key DPAD_CENTER; snap 8-panneau
key DPAD_CENTER; sleep 2; snap 9-choix-android
key BACK; sleep 2; key DPAD_CENTER; sleep 1; key DPAD_DOWN; snap 10-forcer
key DPAD_CENTER; sleep 5; snap 11-superposition
adb logcat -d | grep -E "ActivityTaskManager: (START|Displayed)" | tail -6 | tee -a captures/accueil.txt
adb shell dumpsys package com.android.tv.settings | grep -i accessib | sort -u | tee -a captures/accueil.txt
adb shell settings put secure enabled_accessibility_services fr.lanterne.tv/fr.lanterne.tv.HomeKeyService
adb shell settings put secure accessibility_enabled 1
sleep 3
now() { echo "$1 : $(adb shell dumpsys activity activities | grep -i -m1 resumed)" | tee -a captures/accueil.txt; }
adb shell am start -a android.settings.SETTINGS; sleep 3; now "réglages ouverts"
adb shell input keyevent HOME; for i in 1 2 3 4 5 6 7 8; do sleep 1; now "bouton Accueil, ${i} s"; done
snap 12-force
key DPAD_DOWN DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_LEFT; snap 13-origine; key DPAD_CENTER; sleep 6; now "accueil d'origine demandé"
adb reboot; sleep 5; adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 1; done
for i in 5 10 20 30; do sleep 10; now "après redémarrage, essai $i"; done
snap 14-redemarrage
key DPAD_CENTER; sleep 5; now "appli ouverte"; snap 15-appli
key HOME; sleep 2; snap 16-retour
# ouverture à l'allumage, sans le service d'accessibilité
adb shell settings delete secure enabled_accessibility_services
adb shell appops set fr.lanterne.tv SYSTEM_ALERT_WINDOW allow
sleep 2; adb reboot; sleep 5; adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 1; done
for i in 1 2 3 4; do sleep 10; now "allumage simple, ${i}0 s"; done
adb shell dumpsys accessibility | grep -i "Enabled services" | tee -a captures/accueil.txt
snap 17-allumage
now "fin"
adb shell dumpsys meminfo fr.lanterne.tv | grep -E "TOTAL" | head -2 | tee captures/memoire.txt
adb logcat -d -b crash > captures/crash.txt
adb shell pidof fr.lanterne.tv || exit 1
! grep -q fr.lanterne.tv captures/crash.txt
