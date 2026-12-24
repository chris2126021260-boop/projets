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
adb shell cmd package set-home-activity fr.lanterne.tv/.HomeActivity
key HOME; sleep 2; snap 9-home
adb shell dumpsys meminfo fr.lanterne.tv | grep -E "TOTAL" | head -2 | tee captures/memoire.txt
adb logcat -d -b crash > captures/crash.txt
adb shell pidof fr.lanterne.tv || exit 1
! grep -q fr.lanterne.tv captures/crash.txt
