#!/usr/bin/env bash
# Installs the debug APK on a running emulator and checks that the app finds a
# node in the emulated Wi-Fi network by itself and reaches it over HTTP. The
# Then it signs in as the owner and creates an invitation on the screen. The
# emulator sees this computer as 10.0.2.2, one address of its Wi-Fi subnet.
set -euo pipefail
apk=${1:?usage: android-smoke.sh APK OUTPUT_DIR}
out=${2:?usage: android-smoke.sh APK OUTPUT_DIR}
mkdir -p "$out"
node "$(dirname "$0")/../tests/fake-node.mjs" >"$out/node.log" 2>&1 &
node_pid=$!
finish() {
  adb exec-out screencap -p >"$out/screen.png" || true
  adb logcat -d >"$out/logcat.txt" || true
  adb shell ip -4 addr >"$out/network.txt" || true
  kill "$node_pid"
}
trap finish EXIT
adb install -r "$apk"
adb shell am start -W -n ai.bunker.mobile/.MainActivity
for _ in $(seq 1 60); do
  if grep -q '^GET /v1/auth/bootstrap origin=https://localhost' "$out/node.log"; then
    sleep 5
    adb shell uiautomator dump /sdcard/window.xml >/dev/null
    adb exec-out cat /sdcard/window.xml >"$out/window.xml"
    if grep -q 'EditText' "$out/window.xml" && ! grep -q 'Искать в сети' "$out/window.xml"; then
      echo "the app found the node and offers sign-in"
      cp "$out/window.xml" "$out/sign-in.xml"
      node "$(dirname "$0")/android-invite.mjs" "$out"
      exit 0
    fi
  fi
  sleep 2
done
echo "the app did not reach the node" >&2
cat "$out/node.log" >&2
exit 1
