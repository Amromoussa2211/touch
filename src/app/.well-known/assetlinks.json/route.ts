import { NextResponse } from "next/server";

/**
 * Digital Asset Links: the site's public statement that the Touch Android app may open it.
 *
 * Chrome fetches exactly this path, with no configuration and no fallback, before it lets the
 * installed app open the site fullscreen instead of inside a browser tab. The address is the
 * folder name, which is why this lives outside /api: /.well-known/assetlinks.json is the only
 * URL Android ever reads.
 *
 * The fingerprint below is the SHA-256 of the certificate in the repo's ANDROID_KEYSTORE_BASE64
 * secret. The Android workflow re-reads it from the APK it just built and fails when the two
 * disagree, so this file cannot drift from the key that signs the app.
 */
const PACKAGE = "app.lamsa.touch";
const SHA256 = "F3:58:2A:29:B7:2D:47:DE:DB:21:BB:8D:77:1E:E5:D3:0F:0F:BE:4F:66:B0:7C:36:AC:BB:CA:2E:90:5B:AE:51";

export const dynamic = "force-static";

export function GET() {
  return NextResponse.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: PACKAGE,
        sha256_cert_fingerprints: [SHA256],
      },
    },
  ]);
}
