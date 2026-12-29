#!/usr/bin/env bash
# Quick Launcher for Discord RPC Suite
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
cd "$DIR"

echo "========================================================"
echo "          DISCORD RICH PRESENCE STUDIO (RPC)            "
echo "========================================================"
echo "Select mode:"
echo "  1) Launch Web UI Dashboard (http://localhost:3377)"
echo "  2) Launch Interactive Terminal CLI"
echo "  3) Check Discord IPC Socket Status"
echo "  4) List Saved Presets"
echo "  5) Exit"
echo "--------------------------------------------------------"
read -p "Enter choice [1-5]: " choice

case "$choice" in
  1)
    echo "Starting Web Studio..."
    node cli.js ui
    ;;
  2)
    node cli.js interactive
    ;;
  3)
    node cli.js status
    ;;
  4)
    node cli.js list
    ;;
  *)
    echo "Exiting."
    exit 0
    ;;
esac
