#!/bin/bash
# Essai sur émulateur Android TV : navigation à la télécommande et captures.
set -x
mkdir -p captures
snap() { sleep 2; adb exec-out screencap -p > "captures/$1.png"; }
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 0.6; done; }
adb install -r lanterne.apk || exit 1
# de vraies applis libres, pour juger les icônes (sans gravité si l'une manque)
for id in org.videolan.vlc org.schabi.newpipe de.danoeh.antennapod org.xbmc.kodi com.nononsenseapps.feeder org.jellyfin.androidtv com.aurora.store org.mozilla.fennec_fdroid net.osmand.plus; do
  v=$(curl -sm 20 "https://f-droid.org/api/v1/packages/$id" | python3 -c "import json,sys;d=json.load(sys.stdin);print(' '.join(str(p['versionCode']) for p in d['packages'][:6]))")
  for n in $v; do curl -sfLm 90 -o /tmp/x.apk "https://f-droid.org/repo/${id}_$n.apk" && timeout 90 adb install /tmp/x.apk && break; done
done
adb logcat -c
adb shell am start -W -n fr.lanterne.tv/.HomeActivity
sleep 8
snap 1-accueil
key DPAD_RIGHT; snap 2-droite
key DPAD_RIGHT; sleep 1; adb shell input keyevent DPAD_LEFT; adb exec-out screencap -p > captures/3-bascule.png
key DPAD_DOWN; snap 4-bas
key DPAD_UP DPAD_UP DPAD_RIGHT; snap 5-barre
key DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN; sleep 1; snap 12-pages
key BACK DPAD_UP DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_CENTER; sleep 2; snap 6-reglages
key BACK; sleep 1; key DPAD_DOWN MENU; sleep 1; snap 7-options
key BACK; sleep 1
adb logcat -d -s Lanterne | tee -a captures/accueil.txt
adb shell settings put secure enabled_accessibility_services fr.lanterne.tv/fr.lanterne.tv.HomeKeyService
adb shell settings put secure accessibility_enabled 1
sleep 3
now() { echo "$1 : $(adb shell dumpsys activity activities | grep -i -m1 resumed)" | tee -a captures/accueil.txt; }
adb shell am start -a android.settings.SETTINGS; sleep 3; now "réglages ouverts"
adb shell input keyevent HOME; for i in 1 3; do sleep 1; now "bouton Accueil, ${i} s"; done
snap 8-force
adb reboot; sleep 5; adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 1; done
for i in 5 10 20 30; do sleep 10; now "après redémarrage, essai $i"; done
snap 9-redemarrage
key DPAD_CENTER; sleep 5; now "appli ouverte"; snap 10-appli
key HOME; sleep 2; snap 11-retour
now "fin"
# Ouvrir au démarrage, sans accessibilité : d'abord sans l'autorisation (témoin), puis avec
restart() {
  adb reboot; sleep 5; adb wait-for-device
  until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 1; done
  sleep 30
}
adb shell settings delete secure enabled_accessibility_services
adb shell settings put secure accessibility_enabled 0
restart; now "démarrage sans autorisation"
adb shell appops set fr.lanterne.tv SYSTEM_ALERT_WINDOW allow
adb shell appops write-settings   # sinon adb reboot perd l'autorisation, écrite en différé
adb shell am start -W -a android.settings.action.MANAGE_OVERLAY_PERMISSION; sleep 3; now "page de l'autorisation"; snap 21-autorisation
restart; now "démarrage avec autorisation"; snap 22-demarrage
adb shell appops get fr.lanterne.tv SYSTEM_ALERT_WINDOW
adb logcat -d | grep -E "START u0|Background activity|BootReceiver|Displayed|Start proc.*lanterne" | tee captures/demarrage.txt
sleep 20; now "20 s plus tard"
adb shell dumpsys activity activities | grep -i -m1 resumed | grep -q fr.lanterne.tv/.HomeActivity || exit 1
adb shell dumpsys meminfo fr.lanterne.tv | grep -E "TOTAL" | head -2 | tee captures/memoire.txt
adb logcat -d -b crash > captures/crash.txt
adb shell pidof fr.lanterne.tv || exit 1
! grep -q fr.lanterne.tv captures/crash.txt
