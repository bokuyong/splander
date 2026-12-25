# iOS 출시 안내 (App Store)

> **이름 메모.** 이 게임의 스토어용 이름은 「젬 길드」, 앱 ID는 `io.github.bokuyong.gemguild`입니다. 원래 쓰던
> 이름은 게임 분야에 등록된 다른 회사의 상표와 거의 같아서 바꿨어요. 이름, 설명, 키워드, 스크린샷 어디에도 그 상표를
> 쓰지 마세요. **앱 ID는 첫 업로드 뒤에 바꿀 수 없으니, 이름을 바꾸려면 업로드 전에 하세요.**
>
> 등록 문구, 설문 답, 이미지 목록은 [store/listing.md](../store/listing.md)에 있습니다.

> **솔직한 안내.** 이 저장소의 `ios/` 폴더는 Windows PC에서 `npx cap add ios`로 만들었고,
> 설정(표시 이름, 번들 ID, 세로 고정, 아이콘, 시작 화면)까지만 해 두었습니다. **iOS 앱은 Mac의
> Xcode에서만 빌드·서명·업로드할 수 있어서, 여기서는 빌드가 되는지 확인하지 못했습니다.**
> 아래 순서대로 Mac에서 처음 열 때 작은 수정이 필요할 수 있어요.

웹 앱(GitHub Pages)은 그대로 두고, 같은 `npm run build` 결과물(`dist/`)을
[Capacitor](https://capacitorjs.com)로 감싼 네이티브 앱입니다. iOS 프로젝트는 CocoaPods 대신
**Swift Package Manager**로 만들어져 있어서(`ios/App/CapApp-SPM/Package.swift`) 여는 파일은
`App.xcworkspace`가 아니라 **`ios/App/App.xcodeproj`** 입니다.

## 1. 준비물

| 항목 | 비고 |
|---|---|
| Mac | 있음. Xcode 26이 설치되는 macOS여야 합니다 |
| **Xcode 26 이상** | 2026년 4월 28일부터 iOS 26 SDK로 만든 앱만 업로드할 수 있습니다. App Store에서 무료 설치 |
| Apple Developer Program | 있음(연 US$99). 멤버십이 만료되지 않았는지 확인 |
| Node.js 20 이상 | `brew install node` 또는 nodejs.org |
| 테스트용 iPhone | 시뮬레이터로도 화면은 보이지만 햅틱·실제 WebRTC 확인은 실기기 |

## 2. Mac에서 열기

```bash
git clone https://github.com/bokuyong/splander.git
cd splander              # 저장소 이름은 예전 그대로예요
npm ci                 # 의존성 설치 (package-lock.json 기준)
npm run cap:sync       # 웹 빌드 + ios/App/App/public 에 복사 + Package.swift 갱신
npx cap open ios       # Xcode에서 ios/App/App.xcodeproj 열기
```

Xcode가 처음 열리면 Swift 패키지(Capacitor, 플러그인)를 받느라 1~2분 걸립니다.

## 3. Xcode에서 할 일

1. 왼쪽 트리에서 **App** 프로젝트 → **App** 타깃 → **Signing & Capabilities**
   - **Team**: 내 Apple Developer 팀 선택
   - **Automatically manage signing** 켜기
   - **Bundle Identifier**: `io.github.bokuyong.gemguild` (바꿀 거면 여기와
     `capacitor.config.ts`의 `appId`를 같이)
2. **General** 탭
   - Display Name: 젬 길드 (Info.plist의 `CFBundleDisplayName`)
   - Version(`MARKETING_VERSION`, 지금 1.0.0) / Build(`CURRENT_PROJECT_VERSION`, 올릴 때마다 +1)
   - Minimum Deployments: iOS 15.0 (Capacitor 8 기본값)
   - iPhone 전용으로 설정해 두었습니다. iPad에서는 iPhone 앱 크기로 열리고, iPad 스크린샷은 필요 없어요.
3. 상단에서 시뮬레이터(iPhone 15 등)나 연결한 iPhone을 고르고 **▶ Run**. 처음 실기기에 넣을 때는
   iPhone의 설정 → 일반 → VPN 및 기기 관리에서 개발자 앱을 신뢰해야 합니다.

### 확인할 것

- 검은 화면이 아니라 `#120F20` 배경 위에 홈 화면이 바로 나오는지 (시작 화면은
  `Base.lproj/LaunchScreen.storyboard`, 단색)
- 상태 표시줄 글자가 흰색인지 (`UIStatusBarStyle`, `@capacitor/status-bar` 설정 `style: DARK`)
- 화면이 위아래로 당겨지지(러버밴드) 않는지 (`capacitor.config.ts`의 `ios.scrollEnabled: false`,
  `contentInset: 'never'`)
- 내 차례가 되면 짧게 두 번 진동하는지 (`@capacitor/haptics`)
- 온라인 대전: iPhone 두 대 또는 iPhone + Android/웹. WKWebView의 WebRTC는 iOS 15 이상에서
  동작합니다. 안 되면 Xcode 콘솔의 로그를 확인하세요.

## 4. App Store Connect 등록

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **나의 앱** → **+** → 새로운 앱.
   플랫폼 iOS, 이름, 기본 언어 한국어, 번들 ID(Xcode에서 한 번 서명하면 목록에 나타남), SKU(아무
   고유 문자열).
2. **앱 정보**: 카테고리 게임 → 보드/카드, 콘텐츠 권한, **연령 등급** 설문(폭력·도박 없음 → 4+).
3. **앱 개인정보 보호**: "데이터를 수집하지 않음". 개인정보처리방침 URL과 지원 URL은 `store/listing.md`에 있고,
   앱 안 홈 화면 맨 아래에도 링크가 있습니다(심사 지침 5.1.1 요건).
4. **스크린샷**: iPhone 6.9형 칸에 `store/screenshots/ios-6.9/`의 6장(1320×2868)을 올립니다.
5. 설명, 키워드, 프로모션 텍스트, 저작권, 심사 메모: `store/listing.md`에서 복사.
6. **암호화**: Info.plist에 `ITSAppUsesNonExemptEncryption = NO`가 들어 있어서(HTTPS/WebRTC
   표준 암호화만 사용) 수출 규정 질문은 자동으로 넘어갑니다.

## 5. 업로드와 TestFlight

1. Xcode 상단 기기 선택을 **Any iOS Device (arm64)** 로 바꾸고 **Product → Archive**.
2. Organizer 창이 열리면 **Distribute App → App Store Connect → Upload**. 서명은 자동.
3. 10~30분 뒤 App Store Connect → **TestFlight** 탭에 빌드가 나타납니다. 처음 한 번은
   "수출 규정 준수" 확인이 뜰 수 있는데 "아니요(비면제 암호화 없음)"로 답하면 됩니다.
4. **내부 테스트**: 내 Apple ID(최대 100명)를 테스터로 추가 → iPhone에 TestFlight 앱을 설치하고
   초대를 받아 설치. 심사 없이 바로 됩니다. 외부 테스터(최대 10,000명)는 간단한 심사가 있어요.
5. 괜찮으면 **App Store** 탭 → 버전 → 빌드 선택 → **심사 제출**. 심사는 보통 1~3일.

### 심사에서 걸릴 수 있는 것

- **Guideline 4.2 (최소 기능)**: 웹사이트를 그냥 감싼 앱은 거절됩니다. 이 앱은 네트워크 없이도
  혼자 하기/같이 하기가 되고 햅틱 등 네이티브 기능을 쓰니 설명란에 그 점을 적어 두세요.
- **Guideline 4.1 / 5.2 (모방, 지식재산권)**: 다른 회사의 상표나 제품명을 이름·키워드·설명에 쓰면 안 됩니다. 이름과
  그림은 새로 만들었지만 게임 방식이 알려진 보드게임과 같아서, 모방 앱이라는 지적이 나올 가능성은 남아 있습니다.
- 심사용 메모에 "온라인 대전은 두 기기가 필요하며, 한 기기에서 방을 만들고 5글자 코드를 다른
  기기에서 입력한다"고 적어 두면 심사자가 헤매지 않습니다.

## 6. 업데이트

웹 코드를 고쳤다면 Mac에서 `npm run cap:sync` → Xcode에서 Build 번호를 올리고 → Archive →
Upload → 심사 제출. 네이티브 설정만 바꿨다면 `cap:sync` 없이 Archive만 하면 됩니다.

## 7. 설정된 것들 (참고)

- `ios/App/App/Info.plist`: 표시 이름 젬 길드, 세로 고정, 로컬 네트워크 사용 설명, 다크 모드 고정(`UIUserInterfaceStyle = Dark`), 밝은 상태
  표시줄 글자, `ITSAppUsesNonExemptEncryption = NO`.
- `project.pbxproj`: 번들 ID `io.github.bokuyong.gemguild`, iOS 15.0 이상, iPhone 전용.
- 아이콘: `Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (1024px, 불투명).
  `node scripts/make-icons.mjs`가 다시 만듭니다.
- 시작 화면: 템플릿의 Capacitor 로고 이미지를 지우고 `#120F20` 단색 뷰로 바꿨습니다.
- `ios/App/App/public`(dist 복사본), `capacitor.config.json`, `config.xml`은 git에 올라가지 않고
  `cap sync`가 만듭니다. `Package.swift`(`CapApp-SPM/`)는 플러그인 목록이라 git에 올라갑니다.
