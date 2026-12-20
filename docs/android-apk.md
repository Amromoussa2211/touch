# The Android app

Touch installs on Android as a real app: an icon on the home screen, no browser bar, no URL. It
is a **Trusted Web Activity** (TWA), which is Chrome showing the live site in a window with the
browser chrome removed. The APK is about 2 MB and holds no copy of the site, so every deploy
reaches the app immediately and the app is only rebuilt when the icon, the name or the version
needs to change.

Nothing here goes to Google Play. The APK is attached to a GitHub release and the phone
installs it by sideloading.

## What has to be true for the app to open without a browser bar

Chrome will not hide its own UI on trust. Before it opens the site in the app it fetches

    https://touch-eight-orpin.vercel.app/.well-known/assetlinks.json

and checks that the file names the app's package (`app.lamsa.touch`) with the SHA-256
fingerprint of the certificate the APK is signed with. The file is served by
`src/app/.well-known/assetlinks.json/route.ts`.

If that file is missing, wrong, or lists a different key, the app still runs: it opens the site
inside a browser tab with the URL bar showing. That is the only symptom, which is why the build
job checks the fingerprint itself (below) instead of trusting that the two agree.

## Building a new APK

Actions → **android apk** → *Run workflow*, and set:

- `version_name`: what the phone shows, e.g. `1.0.1`.
- `version_code`: an integer that must be **higher than the build already installed** on the
  phone, or Android refuses the update.

The job installs Java 17 and the Android SDK, decodes the signing key from the repository
secrets, generates the Gradle project from `android/twa-manifest.json` with Bubblewrap, builds
and signs the APK, then:

1. reads the certificate's SHA-256 out of the APK it just built,
2. reads the fingerprint out of the assetlinks route,
3. **fails** if they differ.

Only then does it upload `touch-<version>.apk` to the release `android-v<version>`. The APK is
also kept as a workflow artifact for 30 days.

To rebuild the same version, run it again with the same `version_name`: the release asset is
replaced.

## The signing key

The keystore is **not** in the repo. It is in the repository secrets:

| secret | what it is |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | the whole `.jks`, base64-encoded |
| `ANDROID_KEYSTORE_PASSWORD` | the store password, which is also the key password |
| `ANDROID_KEY_ALIAS` | `touch` |

The key is RSA 2048, valid until 2056, self-signed: `CN=Touch, O=Touch, L=Cairo, C=EG`.
Fingerprint:

    F3:58:2A:29:B7:2D:47:DE:DB:21:BB:8D:77:1E:E5:D3:0F:0F:BE:4F:66:B0:7C:36:AC:BB:CA:2E:90:5B:AE:51

**If the key is lost**, every phone that already has Touch installed has to uninstall it before
it can install a build signed with a new key, because Android will not update an app under a
different certificate. The store password alone cannot recover a lost keystore. Keep a copy of
the `.jks` and its password somewhere outside GitHub as well; the secrets are only readable by
this repository's workflows.

Rotating the key means: new keystore, update the three secrets, put the new fingerprint in
`src/app/.well-known/assetlinks.json/route.ts`, deploy the site, then publish a build under the
same package name. Every installed copy must be uninstalled first.

## What the app is not

- Not a native app: no offline screens beyond what the service worker caches, no push
  notifications through the app shell (the web app's own push subscription is separate), and no
  Play Store listing, review or updates. The store path is still open: this same package and key
  can be uploaded to Play later, with Play's own app-signing key added to the assetlinks list.
- Not a copy of the site: if the deployment is down, the app shows the same error page a browser
  would.
