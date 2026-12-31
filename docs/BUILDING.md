# Building

## Prerequisites (CI)

Ubuntu runner with Java 17, Python 3.11 and aapt/zipalign/apksigner:
```yaml
sudo apt-get install -y aapt zipalign apksigner file zip unzip gzip
```
Repository includes `tools/android.jar`, `tools/r8.jar`, `tools/debug.keystore`.

## Commands

```bash
bash web/build.sh                         # rebuild web fragments + node --check
bash build.sh --no-bypass --out dist/anything-ai.apk
sha256sum dist/anything-ai.apk > dist/SHA256SUMS.txt
```

`build.sh` runs the existing Gradle-free pipeline: generated config/R.java →
javac → D8 → asset staging (`web/` + runtime/env) → aapt package → zipalign →
apksigner → verify.

## Signing

`tools/debug.keystore` is a debug key inherited from the base repo. For release
signing generate a private keystore and inject it in CI secrets:
```bash
keytool -genkey -v -keystore release.keystore -alias anythingai \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Anything-AI"
```
Never commit private keys. Future workflow enhancement: replace debug keystore
with base64 secret `ANDROID_KEYSTORE_BASE64`.
