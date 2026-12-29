# Discord Rich Presence Studio (RPC Suite)

A high-performance, **zero-dependency** Discord Rich Presence (RPC) manager featuring a modern web interface, responsive live profile preview, dynamic status cycling, preset management, and a versatile Command Line Interface (CLI).

---

## 🌟 Key Features

* **⚡ Zero External Dependencies:** Built with native Node.js core modules (`net`, `http`, `fs`, `readline`, `path`, `crypto`). No `npm install` required—runs anywhere immediately.
* **🎨 Modern Web UI Dashboard:**
  * Cyber/Discord dark theme with responsive layout.
  * **Pixel-Accurate Live Discord Profile Preview Card:** Ticking elapsed/countdown timers, large/small asset badges with hover tooltips, display names, and clickable profile buttons.
  * Real-time Server-Sent Events (SSE) stream for instant updates between CLI, server, and browser.
* **🔄 Dynamic Status Cycler & Rotator:** Automatically cycle between multiple activity presets at custom intervals, with dynamic variable tag interpolation:
  * `{time}`: Current local time
  * `{uptime}`: Running application duration
  * `{date}`: Current calendar date
  * `{counter}`: Total cycle count
* **💻 Complete Command Line Interface (CLI):**
  * Set activity directly with CLI flags (`--details`, `--state`, `--timer`, `--button1`, etc.).
  * Instant preset switching from terminal (`node cli.js preset cyberpunk-gaming`).
  * Live IPC socket diagnostics and connection tester.
* **🛡️ Offline / Mock Preview Mode:** Test and customize status presets even when Discord desktop is not open.
* **🌐 Cross-Platform:** Automatically scans and detects Discord IPC sockets across Linux, macOS, and Windows.

---

## 📁 Project Structure

```
discord-rpc-suite/
├── cli.js                  # Main CLI executable and terminal commands
├── server.js               # Lightweight HTTP API & SSE server
├── start.sh                # Interactive bash launcher
├── package.json            # Project metadata & npm scripts
├── config/
│   └── presets.json        # Persistent JSON storage for saved presets
├── lib/
│   ├── discord-ipc.js      # Native Discord IPC socket framing client
│   ├── presets.js          # Preset storage and management
│   └── cycler.js           # Status rotator and tag interpolation engine
└── public/
    ├── index.html          # Web dashboard layout
    ├── style.css           # Discord dark theme stylesheet
    └── app.js              # Real-time UI logic & SSE handler
```

---

## 🚀 Quick Start

### 1. Launch the Studio Launcher
```bash
cd /home/sanchit/Projects/discord-rpc-suite
./start.sh
```

### 2. Or Start the Web Dashboard Directly
```bash
node cli.js ui
# Open http://localhost:3377 in your browser
```

---

## 🛠️ CLI Usage & Commands

```bash
# Display help and options
node cli.js help

# Check if Discord desktop IPC socket is detected
node cli.js status

# List all saved presets
node cli.js list

# Apply a preset directly from terminal
node cli.js preset cyberpunk-gaming

# Set a custom presence with flags
node cli.js set \
  --client-id 1100000000000000001 \
  --details "Developing Open Source" \
  --state "Project: Discord RPC Suite" \
  --timer \
  --large-image "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=512" \
  --large-text "VS Code Studio" \
  --button1 "GitHub Repo|https://github.com/"

# Start the status cycler in terminal
node cli.js cycle --interval 30

# Clear active presence
node cli.js clear
```

---

## 🔑 Getting Your Discord Application Client ID

1. Open the [Discord Developer Portal](https://discord.com/developers/applications).
2. Click **New Application** and give your application a name (this name will appear as the game/activity title on your profile, e.g. "Cyberpunk 2077", "Visual Studio Code", etc.).
3. Under **General Information**, copy your **Application ID** (Client ID).
4. *(Optional)* Under **Rich Presence > Art Assets**, you can upload custom icons to use as named asset keys, or you can paste direct HTTPS image links.
5. Paste your Application ID into the Web Studio or CLI `--client-id` flag.
