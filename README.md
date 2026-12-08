# BunkerAI Mobile App

This client is versioned independently from the Bunker AI gateway. The default
API contract is documented in [`docs/CHANNEL_API.md`](docs/CHANNEL_API.md).

Мобильное Android-приложение (Capacitor + React) для офлайн управления узлом BunkerAI.

## Описание
Приложение служит пультом управления для локального AI Gateway. Оно позволяет взаимодействовать с ИИ голосом и текстом, переключать устройства, а также мониторить метрики сервера (Gateway, Qdrant, Ollama, загруженные модели).
Вся обработка, включая STT (распознавание аудио через Whisper) и TTS (синтез речи через Piper), происходит на локальном сервере.

Перед доступом к чату, истории и голосу приложение требует регистрацию или
вход. Сборка Android хранит отзывной session token через Android Keystore;
browser preview использует только session storage. iOS-сборка не выпускается. Каналы всегда
загружаются заново после проверки пользователя, поэтому локальный кэш одного
пользователя не показывается другому.

## Доступные экраны
- **Чат** – Главный экран. Ввод текста, `Hold-to-Talk` для голоса, панель Quick Actions (температура, реле, поиск в вики).
- **Статус (Мониторинг)** – Состояние и готовность Bunker AI Gateway с автообновлением.
- **Настройки** – Смена адреса узла, выбор языка и настройка TTS. Адрес можно ввести до входа.

## Подключение к 1.1 и 1.2

Укажите локальный HTTPS-адрес, например `https://bunker.local` или
`https://192.168.8.1:8443`. Сертификат должен быть действителен для этого имени или IP,
а его CA должен быть доверенным на телефоне. Android-сборка принимает системные CA и
CA, явно добавленные пользователем в настройки Android. Интернет не требуется.
Обычный HTTP по сети отклоняется; HTTP на loopback оставлен только для локальной разработки.
Если Gateway поставки слушает только loopback Mac, телефон не сможет обратиться к нему
напрямую: нужен настроенный локальный HTTPS-вход к Gateway. Это изменение клиента
не открывает порты Mac и не проксирует служебные интерфейсы. Этот вход должен передавать
`/version`, `/health` и `/health/*`, `/v1/auth/*`, `/v1/channels` и
`/v1/channels/*`, а для голоса также `/api/voice/*`.
Для Android WebView у Core должен быть разрешён origin `https://localhost` для
аутентифицированных запросов (он в списке Core по умолчанию).

Существующий пользователь входит обычным логином. При чистой установке, если Core
требует создания первого администратора, приложение попросит одноразовый установочный
код, выданный самим узлом. Для обычного приглашения применяется отдельное поле.
Сессия хранится для проверенного адреса, а не переносится на другой узел. После обновления
старой версии клиента нужно войти заново: прежние сессии не были привязаны к адресу.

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

The [compatibility contract](contracts/release.json) requires Core `0.3.x` or
`0.4.x` and auth/channels API v1. CI covers three Core inputs:

| Target | Core input |
| --- | --- |
| Legacy regression | `v0.3.2` |
| Bunker AI 1.1 source lock | `62d20b7102cb78ca1431684928c0dd40c67de13a` (`0.4.12`) |
| Bunker AI 1.2 development baseline | `e88c75fb3c344ef28555b7d30508563b75d2b617` (`0.4.12`) |

The 1.2 baseline is not a final release pin. Qualify the installed 1.1 and final
1.2 bundles separately with the Android APK over LAN, including TLS, login, chat,
reconnect and voice on the target phone. The gateway-contract check needs an
isolated Core with an empty user database and, where required, its fixture
bootstrap token in `MOBILE_CONTRACT_BOOTSTRAP_TOKEN`. Never run it against a real
installation.

## Структура проекта
- `src/App.tsx` — Навигация и логика подключения.
- `src/services/` — API, голос, проверка адреса и совместимости, хранение сессии и настроек.
- `src/pages/` — `ChatPage.tsx`, `StatusPage.tsx`, `SettingsPage.tsx`.
- `android/` — Нативный Android проект (сгенерирован через Capacitor).

## Связанные репозитории

- Core runtime: https://github.com/karpizin/bunker-ai
- Operator console: https://github.com/karpizin/bunker-console
- Host operations: https://github.com/karpizin/bunker-ops
