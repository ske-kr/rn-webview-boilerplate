# React Native (Expo) WebView Boilerplate (`rn-webview-boilerplate`)

Next.js 하이브리드 웹뷰 프론트엔드(`ske-kr/nextjs-webview-boilerplate`)와 **1:1 브릿지 타입 계약을 공유**하는 **React Native (Expo Router + New Architecture + `react-native-webview`) 멀티레포 모바일 앱 보일러플레이트**입니다.

---

## ✨ 핵심 기술 스택 및 탑재 기능

- **Framework**: Expo SDK (New Architecture 활성), React Native, Expo Router (파일 기반 라우팅), TypeScript
- **1:1 Universal WebView Bridge (`src/bridge/`)**:
  - `DEVICE:GET_INFO`: `expo-device` & `expo-constants` 기반 실제 디바이스/OS/앱 버전 반환
  - `AUTH:GET_TOKEN`: `expo-secure-store` (네이티브 암호화 키체인/키스토어) 기반 토큰 동기화
  - `UI:HAPTIC_FEEDBACK`: `expo-haptics` 기반 실제 네이티브 진동(Light, Medium, Heavy, Success, Warning, Error) 실행
  - `UI:SHOW_TOAST`: 네이티브 토스트 오버레이 렌더링
  - `SHARE:NATIVE_SHARE`: OS 기본 네이티브 공유 시트(`Share.share`) 호출
  - `NAVIGATION:CLOSE_WEBVIEW`: 웹뷰 닫기 이벤트 핸들링
- **Native → Web 실시간 이벤트 발송 (`emitNativeEvent`)**:
  - 앱 포그라운드/백그라운드 전환(`AppState`) 감지 시 자동으로 웹뷰에 `LIFECYCLE:APP_STATE_CHANGE` 전송
  - 네이티브 토큰 갱신 시 `AUTH:TOKEN_UPDATED` 전송
  - Android 하드웨어 뒤로가기 클릭 시 `NAVIGATION:BACK_PRESSED` 전송
- **실서비스 & 앱스토어 심사 필수 UX 내장**:
  - **Android 물리 뒤로가기(`BackHandler`)**: 웹뷰 히스토리가 있으면 뒤로 이동, 루트 페이지에서는 "한 번 더 누르면 종료" 토스트 동작
  - **오프라인/연결 오류 네이티브 폴백 화면**: 웹 서버 장애나 네트워크 단절 시 빈 흰 화면 대신 네이티브 재시도/URL 변경 화면 노출
  - **개발자 디버그 바 (`EXPO_PUBLIC_DEBUG_BAR`)**: 앱 안에서 웹뷰 접속 URL을 즉시 변경하거나 Native→Web 토큰 푸시를 원클릭으로 테스트 가능
- **Code Quality**: Biome (린터 & 포매터) + Husky + `lint-staged`

---

## 📂 디렉토리 구조

```text
├── src/
│   ├── app/
│   │   ├── _layout.tsx          # SafeAreaProvider, StatusBar, Expo Router Stack
│   │   └── index.tsx            # 메인 WebView 컨테이너, BackHandler, Error Fallback, Debug Bar
│   ├── bridge/
│   │   ├── types.ts             # Next.js 프론트엔드와 100% 동일한 브릿지 타입 계약
│   │   └── native-bridge.ts     # Web <-> Native 메시지 디스패처 및 네이티브 액션 실행기
│   ├── config/
│   │   └── env.ts               # Android 에뮬레이터(10.0.2.2) 자동 매핑 및 환경변수 설정
│   └── storage/
│       └── token-storage.ts     # expo-secure-store 기반 네이티브 토큰 저장소
├── app.json                     # Expo 앱 설정 (New Architecture, Bundle ID, Plugins)
├── biome.json                   # Biome 설정
└── package.json
```

---

## 🚀 시작하기 (Next.js 프론트엔드와 동시 실행)

1. 먼저 **`nextjs-webview-boilerplate`** 개발 서버(`http://localhost:3000`)를 실행합니다.
2. 이 레포지토리에서 Expo 개발 서버를 실행합니다:

```bash
# 의존성 설치
pnpm install

# Expo 개발 서버 시작 (iOS Simulator / Android Emulator / Expo Go)
pnpm start

# 타입 검사 및 Biome 린트/포매팅
pnpm typecheck
pnpm lint:fix
```

> 💡 **팁**: Android 에뮬레이터에서 실행 시 `http://localhost:3000`은 자동으로 호스트 PC 주소인 `http://10.0.2.2:3000`으로 변환되며, 실기기(Expo Go) 테스트 시에는 하단 디버그 바의 **[URL 설정]** 버튼을 눌러 PC의 로컬 IP(예: `http://192.168.0.x:3000`)로 즉시 전환할 수 있습니다.
