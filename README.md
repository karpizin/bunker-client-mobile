# BunkerAI Mobile App

This client is versioned independently from the Bunker AI gateway. The default
API contract is documented in [`docs/CHANNEL_API.md`](docs/CHANNEL_API.md).

Мобильное Android-приложение (Capacitor + React) для офлайн управления узлом BunkerAI.

## Описание
Приложение служит пультом управления для локального AI Gateway. Оно позволяет взаимодействовать с ИИ голосом и текстом, переключать устройства, а также мониторить метрики сервера (Gateway, Qdrant, Ollama, загруженные модели).
Вся обработка, включая STT (распознавание аудио через Whisper) и TTS (синтез речи через Piper), происходит на локальном сервере.

Перед доступом к чату, истории и голосу приложение требует регистрацию или
вход. Нативная сборка хранит отзывной session token в iOS Keychain или Android
Keystore; browser preview использует только session storage. Каналы всегда
загружаются заново после проверки пользователя, поэтому локальный кэш одного
пользователя не показывается другому.

## Доступные экраны
- **Чат** – Главный экран. Ввод текста, `Hold-to-Talk` для голоса, панель Quick Actions (температура, реле, поиск в вики).
- **Статус (Мониторинг)** – Состояние сервисов BunkerAI Gateway, работает с автообновлением.
- **Настройки** – Выбор IP сервера/портов (вручную или через встроенный mDNS-поиск), выбор языка и настройка TTS.

## Требования для сборки
- Node.js 22.x
- **Java/JDK 21** (Необходим для сборки Capacitor Android платформы через Gradle)
- Android SDK

### Установка (macOS)
```bash
# Установка JDK 21 (Homebrew)
brew install openjdk@21
# Добавление в PATH
export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"
export JAVA_HOME="/opt/homebrew/opt/openjdk@21"
export ANDROID_HOME="$HOME/Library/Android/sdk"
```

## Сборка и запуск

```bash
# Установка зависимостей
npm install

# Сборка web-проекта (Vite)
npm run build

# Синхронизация платформы Android (копирование web-ассетов)
npx cap sync android

# Сборка APK-файла (debug)
cd android && ./gradlew assembleDebug

# Поиск готового APK
ls app/build/outputs/apk/debug/app-debug.apk
```

## Проверка изменений

```bash
npm ci
npm run lint
npm run build
npm run audit:runtime
npm run audit:tooling
npx cap sync android
```

The audit policy and current build-only exceptions are documented in
[`docs/DEPENDENCY_SECURITY.md`](docs/DEPENDENCY_SECURITY.md).

The supported core range and API versions are declared in
[`contracts/release.json`](contracts/release.json). This repository runs the
build, unit tests and security checks without access to private Core source.
The gateway compatibility matrix runs separately in private Core CI against
an isolated gateway with disposable credentials. The local contract utility
is for development fixtures, not for a deployed gateway.

## Структура проекта
- `src/App.tsx` — Навигация и логика подключения.
- `src/services/` — Инкапсулированная логика `api.ts`, `voice.ts`, `discovery.ts` (mDNS), `storage.ts`.
- `src/pages/` — `ChatPage.tsx`, `StatusPage.tsx`, `SettingsPage.tsx`.
- `android/` — Нативный Android проект (сгенерирован через Capacitor).

## Связанные репозитории

- Core runtime: https://github.com/karpizin/bunker-ai
- Operator console: https://github.com/karpizin/bunker-console
- Host operations: https://github.com/karpizin/bunker-ops
