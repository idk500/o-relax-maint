# Common environment for the O Relax maintenance build. Sourced, not executed.
WS=${HOME}/.zcode/workspace/8d6ee128-8788-4e92-a56b-fb218a306583
MAINT="$WS/orelax-re/maint"
ORIG_APK="$MAINT/original/O Relax.apk"
APKTOOL="$WS/orelax-re/tools/apktool.sh"
SIGN="$WS/orelax-re/tools/sign.sh"
BT="$HOME/Library/Android/sdk/build-tools/35.0.0"
SDK="$HOME/Library/Android/sdk"
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
JAVA="$JAVA_HOME/bin/java"
JAVAC="$JAVA_HOME/bin/javac"
SMALI_CP="$(sed 's/CLASSPATH=//' "$WS/orelax-re/tools/resolve/cp2.txt")"
ADB="$SDK/platform-tools/adb"
MAINT_BUILD="$MAINT/build"
DECODED="$MAINT_BUILD/decoded"
UNSIGNED="$MAINT_BUILD/unsigned.apk"
# Release identity of the build this tree produces (verify.sh asserts both).
MAINT_VC=140
MAINT_VN="idk500-270102"
OUT_APK="$MAINT/out/O-Relax-maint-${MAINT_VC}.apk"
# android.jar used as bootclasspath / d8 lib. Keep at the targetSdk level (35 is the
# newest platform installed here; 36 would hide the need for the reflective API-36 calls).
ANDROID_PLATFORM="${ANDROID_PLATFORM:-35}"
RUN_DIR="$WS/orelax-maint-run6-2027-01-02"
