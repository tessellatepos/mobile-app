# Tessellate mobile app

The Android and iPad app for Tessellate, an open source point-of-sale platform.
It shows the store's till on a tablet and takes card payments with a Square
reader.

The till itself is the
[web frontend](https://github.com/tessellatepos/frontend), shown in a WebView.
When a sale is paid by card, the till asks the app to take the payment, and the
app runs Square's Mobile Payments SDK. The app sends the till only the payment's
result; the [backend](https://github.com/tessellatepos/backend) then checks that
payment with Square. Card details never reach the till or the backend.

Tessellate is in alpha. Run the same version of the app, frontend and backend.

## What you need

| | Android | iOS |
|---|---|---|
| Device | Android 9 (API 28) or newer | iPad on iPadOS 18 or newer, used in landscape |
| Where to get it | the APK on a [release](https://github.com/tessellatepos/mobile-app/releases) after 0.0.3-alpha, or build it | build it; an iPad needs your own [signing](#ios-signing) |

You also need a running Tessellate backend and frontend that the tablet can
reach. Card payments need a store connected to Square and a Square reader.

## Set up a tablet

1. Open the app and enter the backend's address. This is the backend itself
   (port 3000 by default), not the page staff open in a browser. The backend
   also has to know where the till is: set its `FRONTEND_URL` to an address the
   tablet can open.
2. In the admin site, open **Settings**, then **Devices**, and choose **Pair a
   phone**. Enter the code it shows in the app.
3. Allow the permissions the card reader needs, then press **Finish**.

To open the app's settings later, press and hold the bottom left corner of the
till and enter the admin PIN. The owner sets that PIN on the same **Devices**
page.

## Develop

You need Node.js 22.11 or newer, pnpm, and React Native's
[native tools](https://reactnative.dev/docs/set-up-your-environment). Android
builds use Java 21. iOS builds need a Mac with Xcode.

```sh
pnpm install   # also applies patches/ (Package.swift files for the iOS SPM build)
pnpm dev       # starts Metro; leave it running
```

- **Android:** run `pnpm android` in a second terminal. An emulator reaches a
  backend on your computer at `http://10.0.2.2:3000`.
- **iOS:** run `pnpm exec react-native spm update --yes` to download the native
  packages, then open `ios/Tessellate.xcodeproj` in Xcode and run the `tessellatepos`
  scheme on an iPad simulator. Native packages come from Swift Package Manager,
  so there is no `pod install` step.

| Command | What it does |
|---|---|
| `pnpm test` | Runs the unit tests |
| `pnpm lint` | Checks lint rules |
| `pnpm typecheck` | Checks types |

`e2e/` holds [Maestro](https://maestro.mobile.dev) flows that drive the app on an
emulator against a real backend.

The Square application id is set in
`android/app/src/main/java/com/tessellatepos/MainApplication.kt` and in
`ios/Tessellate/Info.plist` (`SQUARE_APP_ID`). It must belong to the same Square
application as the backend's `SQUARE_APPLICATION_ID`.

To try card payments without a reader, use a Square sandbox application id in
both places and in the backend, and set `SQUARE_ENVIRONMENT=sandbox` on the
backend. Then make a debug build and turn on **Mock reader** in the app's
settings.

## CI and builds

All builds run on GitHub-hosted runners.

| Workflow | When | Output |
|---|---|---|
| `ci.yml` | PRs, `main` | lint, typecheck (against the SDK nightly when one exists), jest |
| `android.yml` | PRs, `main`, releases, manual | release APK, signed with the debug key |
| `ios.yml` | PRs, `main`, releases, manual | simulator app (zip), plus a signed IPA when signing is set up |

Builds land in the run's Artifacts. Publishing a GitHub release also attaches
them to that release, versioned from its tag (for example
`tessellate-0.0.4-alpha.apk`).

### iOS signing

Without these secrets the iOS job builds only the simulator app:

| Secret | Value |
|---|---|
| `IOS_DIST_CERT_P12` | `base64 -i cert.p12`, the signing certificate exported from Keychain Access |
| `IOS_DIST_CERT_PASSWORD` | the password chosen when exporting it |
| `IOS_PROVISIONING_PROFILE` | `base64 -i profile.mobileprovision`, for `com.tessellatepos` |

The `IOS_EXPORT_METHOD` repo variable must match the profile type:
`release-testing` (ad hoc, the default), `debugging` (development) or
`app-store-connect`.

## License

[AGPL-3.0-only](LICENSE)
