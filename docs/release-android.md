# Android 출시 안내 (Google Play)

> **이름 메모.** 이 게임의 스토어용 이름은 「젬 길드」, 앱 ID는 `io.github.bokuyong.gemguild`입니다. 원래 쓰던
> 이름은 게임 분야에 등록된 다른 회사의 상표와 거의 같아서 바꿨어요. 이름, 설명, 키워드, 스크린샷 어디에도 그 상표를
> 쓰지 마세요. **앱 ID는 첫 업로드 뒤에 바꿀 수 없으니, 이름을 바꾸려면 업로드 전에 하세요.**
>
> 등록 문구, 설문 답, 이미지 목록은 [store/listing.md](../store/listing.md)에 있습니다.

웹 앱(GitHub Pages)은 그대로 두고, 같은 `npm run build` 결과물(`dist/`)을
[Capacitor](https://capacitorjs.com)로 감싼 네이티브 앱입니다. `android/` 폴더가 Android
Studio 프로젝트이고, 설정은 `capacitor.config.ts` 한 파일에 있어요.

## 1. 준비물 (이 PC에 이미 있음)

| 항목 | 위치 / 값 |
|---|---|
| Node.js 24 | `node -v` |
| Android SDK | `C:\Users\bokuy\AppData\Local\Android\Sdk` (`ANDROID_HOME`) |
| JDK 21 | Android Studio에 들어 있는 JBR: `C:\Program Files\Android\Android Studio\jbr` |

Capacitor 8은 **JDK 21**이 필요합니다. 터미널의 기본 `java`는 17이라서, 빌드 전에 `JAVA_HOME`을
JBR로 맞춰 주세요. (매번 치기 귀찮으면 사용자 환경 변수 `JAVA_HOME`에 넣어 두면 됩니다.)

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
```

## 2. 디버그 APK 만들기 (내 폰에서 바로 써 보기)

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
npm run android:debug
```

이 한 줄이 `npm run build` → `npx cap sync`(dist를 android/ios 프로젝트로 복사) →
`gradlew assembleDebug`를 차례로 합니다. 결과물:

```
android\app\build\outputs\apk\debug\app-debug.apk   (약 7.5 MB)
```

폰에 설치하려면 USB 디버깅을 켜고:

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r android\app\build\outputs\apk\debug\app-debug.apk
```

에뮬레이터(Android Studio → Device Manager → Pixel_7)에서도 같은 명령으로 설치됩니다.
Android Studio에서 열어 보려면 `npx cap open android`.

단계를 따로 실행하고 싶을 때:

```powershell
npm run cap:sync                 # 웹 빌드 + 네이티브 프로젝트에 복사 (웹 코드를 고쳤으면 항상 먼저)
cd android
.\gradlew.bat assembleDebug      # 디버그 APK
.\gradlew.bat bundleRelease      # 릴리스 AAB (아래 서명 설정 뒤에)
```

### 버전 올리기

`android/app/build.gradle`의 `versionCode`(정수, 올릴 때마다 +1)와 `versionName`("1.0.1" 같은
표시용)을 고칩니다. Play는 같은 `versionCode`를 두 번 받지 않아요.

### 아이콘

런처 아이콘(adaptive + 구형 기기용)은 `node scripts/make-icons.mjs`가
`public/favicon.svg`와 같은 그림으로 만들어 `android/app/src/main/res/mipmap-*/`에 씁니다.
스토어 등록용 512px 아이콘은 `store/play-icon-512.png`. 그림을 바꿨으면 스크립트를 다시 돌리세요.

## 3. 릴리스 서명 (키스토어)

Play에 올리는 AAB는 내 키로 서명해야 합니다. **키스토어와 비밀번호는 절대 git에 올리지 마세요**
(`.gitignore`에 `*.keystore`, `*.jks`, `android/keystore.properties`가 들어 있어요).
키를 잃어버리면 같은 앱으로 업데이트를 낼 수 없으니 안전한 곳에 백업하세요.

### 3-1. 키스토어 만들기 (한 번만)

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v `
  -keystore C:\Users\bokuy\gemguild-release.jks -alias gemguild `
  -keyalg RSA -keysize 2048 -validity 10000
```

이름/조직 등을 묻는 질문에 답하고 비밀번호를 정합니다. 프로젝트 폴더 **밖**에 두는 걸 권해요.

### 3-2. 비밀번호 파일

`android/keystore.properties` (git에 안 올라감). 이 파일이 있으면 `android/app/build.gradle`이 알아서
릴리스 빌드에 서명하고, 없으면 서명되지 않은 파일이 나옵니다(Play가 받지 않음).

```properties
storeFile=C:/Users/bokuy/gemguild-release.jks
storePassword=여기에_키스토어_비밀번호
keyAlias=gemguild
keyPassword=여기에_키_비밀번호
```

### 3-3. AAB 만들기

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
npm run android:release
```

결과물: `android\app\build\outputs\bundle\release\app-release.aab`. 이 파일을 Play Console에 올립니다.
(Android Studio의 Build → Generate Signed App Bundle 메뉴로 해도 같은 결과예요.)

## 4. Google Play에 올리기

1. **개발자 계정**: 이미 있음. [play.google.com/console](https://play.google.com/console)
2. **앱 만들기**: 이름, 기본 언어(한국어), 게임, 무료.
3. **스토어 등록정보**: 문구와 이미지는 `store/listing.md`와 `store/` 폴더의 것을 그대로 씁니다.
4. **앱 콘텐츠**(정책 설문): `store/listing.md`의 표를 보고 답합니다. 개인정보처리방침은
   `public/privacy.html`이 웹에 배포된 주소입니다. 앱에 통계·광고·계정을 추가하면 이 페이지와
   "데이터 보안" 답도 함께 고쳐야 합니다.
5. **앱 서명**: 처음 AAB를 올릴 때 "Play 앱 서명" 사용에 동의하면 Google이 최종 서명 키를
   보관하고, 내 키스토어는 업로드 키로 쓰입니다. (권장.)
6. **테스트 트랙**: 내부 테스트 → 비공개 테스트 → 프로덕션. **2023년 11월 13일 뒤에 만든 개인 개발자
   계정은 비공개 테스트에 테스터 12명 이상이 14일 연속 참여해야** 프로덕션을 신청할 수 있습니다. 중간에
   나갔다 들어오면 그 사람의 14일이 다시 시작돼요. 신청 심사는 보통 7일 이내입니다.
   ([Google 안내](https://support.google.com/googleplay/android-developer/answer/14151465))
7. 프로덕션 출시 후 심사는 보통 며칠. 업데이트는 `versionCode`를 올려 새 AAB를 올리면 됩니다.

## 5. 설정된 것들 (참고)

- `capacitor.config.ts`: 앱 ID `io.github.bokuyong.gemguild`, 배경색 `#120F20`, 핀치 줌 금지,
  Android `allowMixedContent: false`, 상태 표시줄은 어두운 배경에 밝은 아이콘.
- `AndroidManifest.xml`: 세로 고정(`screenOrientation="portrait"`; Android 16은 큰 화면에서
  이 설정을 무시합니다), `usesCleartextTraffic="false"`, `allowBackup="false"`(개인정보처리방침대로 기기 밖에 백업하지 않음). 권한은 INTERNET과
  (햅틱 플러그인이 넣는) VIBRATE뿐.
- `minSdk 24`(Android 7.0) / `targetSdk 36`(Android 16). Play는 2026년 8월 31일부터 36 이상을 요구합니다.
- 시작 화면: 별도 이미지 없이 `#120F20` 단색 창 위에 런처 아이콘(Android 12+ 시스템 스플래시).
- 네이티브 앱 안에서는 PWA 서비스 워커를 등록하지 않습니다(파일이 앱 안에 있으니 필요 없음).
  "내 차례" 진동은 `@capacitor/haptics`로 울립니다.
- `android/` 아래 `app/build`, `.gradle`, `local.properties`, `app/src/main/assets/public`
  (dist 복사본)은 git에 올라가지 않고 빌드 때마다 다시 만들어집니다.
