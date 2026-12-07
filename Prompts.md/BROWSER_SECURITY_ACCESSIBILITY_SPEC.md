# Browser, Security, Privacy and Accessibility Specification

## 1. Browser support policy

Desktop Chromium is the first target. Firefox and Safari/WebKit are supported only after actual testing. Record exact browser version, operating system, GPU, driver, input devices and test result. Do not claim universal browser compatibility based on one browser.

WebGL 2 is the baseline renderer requirement for the current implementation. Provide capability detection and a helpful unsupported-device screen. WebGPU may be evaluated as an optional future renderer, but it must not be required for the initial game or silently replace the tested WebGL path.

## 2. Browser lifecycle states

Handle: initial load; asset progress; missing/corrupt asset; offline reload; page visibility hidden; tab suspended; window resize; fullscreen transition; pointer lock lost; controller disconnected; audio device changed; storage unavailable; storage quota reached; WebGL context lost/restored; browser refresh during save; and fatal renderer failure.

On tab hide, pause simulation and audio, preserve a safe checkpoint if appropriate, and reset frame delta on resume. Never simulate a large physics jump after a suspended tab returns.

## 3. Asset and dependency security

- Pin exact dependency versions and commit the package lockfile.
- Review dependency licenses and known vulnerabilities before release.
- Keep runtime dependencies minimal.
- Do not load executable code from untrusted remote sources.
- Do not use `eval`, `new Function`, or unsafe string-to-code patterns.
- Render player-authored or imported text as text, not raw HTML.
- Validate asset manifests, filenames, MIME expectations and size limits.
- Use a Content Security Policy appropriate to the actual deployment origin and build output.
- Validate save/import payloads before any state mutation.
- Bound array lengths, strings, numeric ranges and object graph depth in imported data.

## 4. Privacy rules

The initial game is local-first and single-player. No account, analytics, trackers, ads, remote profile, online leaderboard or network gameplay service is required. Do not add telemetry silently. A player-invoked diagnostics export may include build/browser/GPU error details, but must preview what is included and require explicit export. Do not include personal files or browser identifiers.

Explain that browser storage may be cleared by the user, browser cleanup, private mode or device policy. Provide manual export/import and clear save deletion confirmation. Never transmit save data.

## 5. Storage and save recovery

Use versioned IndexedDB records for full saves. Use atomic/transactional writes or a rotating backup strategy. Validate a save in a temporary object before replacing live state. Keep at least one known-good backup. Import must show slot, version, playtime and summary before commit. Reject malformed saves without damaging current slots. Handle quota errors with a clear message and suggest exporting/deleting an old slot; never silently drop progress.

## 6. Accessibility baseline

- Complete keyboard operation for menus and gameplay where controls permit.
- Controller navigation with visible focus and consistent back/cancel behaviour.
- Rebindable controls and hold/toggle alternatives.
- Adjustable subtitle size, background, speaker labels and dialogue volume.
- Independent master/music/ambience/effects/voice sliders.
- UI scale, text size, high contrast and colour-vision-friendly palette.
- Important map/objective information must not rely on colour alone.
- Reduced camera shake, motion blur, flashing, bloom and screen distortion.
- Camera sensitivity, invert axis and FOV controls where safe.
- Driving and aiming assists that can be adjusted independently.
- Pause single-player simulation at any time outside explicitly defined non-pausable transitions; those transitions should be rare and communicated.
- No rapid flashing patterns; respect reduced-motion settings.

## 7. Localization and right-to-left support

Use string keys and locale bundles. Do not concatenate translated sentence fragments. Support plural and gender/context notes. Provide fallback fonts with verified glyph coverage. If adding Urdu/Arabic, implement shaping and bidirectional text through a verified library/strategy, test mixed Latin/digits/punctuation, and test menu navigation and subtitles. Do not claim RTL support from CSS `text-align:right` alone.

## 8. Testing matrix

For each supported browser/device tier, test clean boot, new game, movement, driving, controller connect/disconnect, pointer lock exit, fullscreen, pause/resume, tab suspend/resume, save/load, import/export, storage quota, offline reload after initial cache, resize, WebGL context loss if testable, audio output and one complete mission. Record failures; do not silently drop support.

## 9. Release-blocking checks

No release if: saves can be overwritten by malformed data; an untrusted string can execute as HTML/script; user data is transmitted without clear opt-in; a core control is unreachable; focus is invisible; subtitles cannot be read; the game loses progress on ordinary refresh; or the production build has unresolved asset paths.
