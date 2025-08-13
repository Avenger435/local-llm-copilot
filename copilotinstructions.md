# Local Copilot Extension for VSCode

## 🧠 Overview
This extension enables seamless interaction between VSCode and locally hosted LLMs (e.g., Ollama, LM Studio, llama.cpp). It mimics GitHub Copilot's interface and intelligence, while ensuring user control over models and privacy via local execution.

---

## 🔧 Features

### 1. Local LLM Integration
- Connect to multiple engines:
  - Ollama
  - LM Studio
  - llama.cpp
- Detect running instances automatically, or allow manual endpoint configuration.
- Support dynamic model listing and selection through UI dropdown.

### 2. Chat Interface
- Embed chat panel mimicking Copilot Chat UX:
  - Multi-turn conversation flow with context preservation.
  - Model selection dropdown inside the chat window.
  - Support streaming or batch responses (depending on engine capabilities).
- Provide contextual awareness via:
  - Open files
  - Selected code
  - Terminal output (optional toggle)

### 3. Core Interaction Modes
#### ✍️ Ask Mode
- Quick Q&A and troubleshooting.
- Focused on short, direct interactions.

#### 🤖 Agent Mode
- Executes multi-step operations (e.g., refactoring entire modules).
- Supports natural language task description → actionable steps.

#### 🪄 Edit Mode
- Enables direct code suggestions in editor:
  - Inline changes and annotations.
  - Accept/reject toggle and preview diff.

---

## 🗂️ Setup Instructions

### Prerequisites
- Node.js + npm installed.
- VSCode (latest version).
- At least one local LLM running and exposed via HTTP/WebSocket.

### Installation
```bash
git clone https://github.com/your-username/local-copilot
cd local-copilot
npm install
code .