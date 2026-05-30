# SnippetBox 🚀

> Secure, Offline-First Code Snippet Workspace for Developers

SnippetBox is a modern, developer-focused mobile application built using **Expo (SDK 55)**, **React Native**, and **TypeScript**. It serves as a personal, secure workspace directly on your device to store reusable code, organize development resources, and run offline code formatting or AI-powered code analysis.

The application follows an **offline-first architecture**, utilizing local database storage, sandboxed filesystem access, and OS-level secure keychains.

---

## 📱 Key Features

### 1. Snippet Management & Syntax Editor

- **Snippet CRUD**: Create, read, update, and delete code snippets offline.
- **Auto-Highlighting Editor**: Displays color-coded syntax highlighting (for keywords, symbols, strings, and comments) inline.
- **Focus & Blur Transitions**: Defaults to showing a read-only highlighted code block. Tapping it seamlessly focuses into a monospace text input editor. Tapping away instantly locks and formats it back.
- **Organization**: Filter by programming language pills (TypeScript, JS, Python, Go, Rust, SQL, Shell, etc.) and search instantly via title, content, or tags.

### 2. Offline-First Storage Layer

- **Preferences**: Stored locally in `@react-native-async-storage/async-storage` (e.g. AI models).
- **SQLite Database**: Uses the Promise-based `expo-sqlite` API to run schema migrations, cascade deletion foreign keys, and perform indexed full-text searches offline.
- **Secure Vault**: Gemini AI keys are encrypted and stored at the OS-level using `expo-secure-store`.

### 3. Sandboxed File Explorer

- **Screen Captures**: Attach local images or screenshots to snippets. They are copied into the sandbox attachments folder.
- **File System Explorer**: Browse folders inside the sandboxed `FileSystem.documentDirectory` (`attachments/`, `exports/`, `templates/`).
- **Copy & Move Modals**: Move or copy files between different sandboxed subdirectories.
- **Native Exporter & Sharing**: Export code files in `.txt`, `.js`, or `.json` formats and share them to other apps using `expo-sharing`.

### 4. Hybrid Code Formatting & AI Analysis

- **Offline Formatting**: Instantly formats JavaScript, TypeScript, CSS, HTML, and JSON locally using `js-beautify`. Clean auto-indents Python using whitespace rules.
- **Gemini AI Formatter**: Formats any programming language using Gemini flash models when online.
- **Developer AI Assist**: Allows generating step-by-step logic explanations, quick summaries, or refactored improvement ideas.

### 5. Layout Excellence

- **Keyboard Avoiding View**: Form scroll views dynamically shift above the virtual keyboard to prevent input fields from being hidden on iOS/Android.
- **Notch Safe Layouts**: Wrapped in `SafeAreaView` from `react-native-safe-area-context` to respect notches, system gesture bars, and status borders.
- **Global Toasts**: Non-blocking, animated top toasts notify user of validations, successes, or failures, while retaining confirmation alerts for destructive items.

---

## 🛠️ Technology Stack

- **Framework**: [Expo SDK 55](https://expo.dev) & React Native
- **Language**: TypeScript
- **Database**: `expo-sqlite`
- **Secure Key Vault**: `expo-secure-store`
- **Local Files**: `expo-file-system` (legacy imports for backward compatibility)
- **Icons**: `lucide-react-native`
- **Animations**: `react-native-reanimated`
- **Formatter**: `js-beautify`

---

## 🗄️ Database Schema

```mermaid
erDiagram
    snippets {
        INTEGER id PK
        TEXT title
        TEXT code
        TEXT language
        TEXT tags
        INTEGER is_favorite
        TEXT created_at
        TEXT updated_at
    }
    snippet_attachments {
        INTEGER id PK
        INTEGER snippet_id FK
        TEXT file_name
        TEXT file_path
        TEXT file_type
        TEXT created_at
    }
    snippets ||--o{ snippet_attachments : "has attachments (ON DELETE CASCADE)"
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have Node.js and the Expo CLI / Go client installed.

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up API Keys

1. Open the app.
2. Navigate to the **Settings** tab.
3. Paste a valid **Gemini API Key** and press **Save Key** (stored securely in the device Keychain).
4. Tap **Preload Boilerplates** to load templates into the File System and default database snippets.

### 3. Run the App

- **Android**:
  ```bash
  npm run android
  ```
- **iOS**:
  ```bash
  npm run ios
  ```

---

## 🧪 Verification & Development

To compile TypeScript and verify that types resolve perfectly:

```bash
npx tsc --noEmit
```

To run lints:

```bash
npx expo lint
```
