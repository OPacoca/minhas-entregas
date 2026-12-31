#!/bin/bash
# instala, liga o botão, toca nele e mostra as telas no registro
P=br.com.minhasentregas.botao
foto(){ adb exec-out screencap -p > /tmp/$1.png; convert /tmp/$1.png -resize 320x -quality 55 /tmp/$1.jpg; echo "FOTO:$1:$(base64 -w0 /tmp/$1.jpg)"; }
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell appops set $P SYSTEM_ALERT_WINDOW allow
adb shell appops set $P PROJECT_MEDIA allow
adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb logcat -c
adb shell am start -W -n $P/.Tela; sleep 12; foto abriu
adb shell am start -n $P/.Tela --ez ligar true; sleep 8
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | grep -o 'text="[^"]\{1,60\}"' | head -20; foto ligou
adb shell input keyevent HOME; sleep 2
# o botão nasce em x=8dp y=260dp, com 60dp
D=$(adb shell wm density | tail -1 | grep -o '[0-9]*$'); X=$((38*D/160)); Y=$((338*D/160)); echo "toque $X $Y"
adb shell input tap $X $Y; sleep 1; foto tocou; sleep 3; foto depois
adb shell input tap $X $Y; sleep 3; foto denovo
echo "JANELAS:"; adb shell dumpsys window windows | grep -A12 "minhasentregas" | grep -E "Window #|mFrame|frame=|touchable|isVisible|mAttrs" | head -30
echo "SERVICO: $(adb shell dumpsys activity services $P | grep -c 'isForeground=true')"
echo "ERROS:"; adb logcat -d | grep -iE "FATAL|AndroidRuntime: [^>SCEU]|untrusted|obscur|$P.*(Exception|Error)|[WEI] botao" | head -40
exit 0
