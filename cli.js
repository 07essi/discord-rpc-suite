#!/usr/bin/env node
// Discord RPC Suite - Command Line Interface (CLI)
const readline = require('node:readline');
const { DiscordIPC } = require('./lib/discord-ipc');
const { PresetsManager } = require('./lib/presets');
const { StatusCycler } = require('./lib/cycler');
const { RPCServer } = require('./server');

// ANSI Color Helpers
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  blurple: '\x1b[38;2;88;101;242m',
  green: '\x1b[38;2;35;165;90m',
  red: '\x1b[38;2;242;63;67m',
  yellow: '\x1b[38;2;240;178;50m',
  cyan: '\x1b[38;2;88;166;255m',
  gray: '\x1b[90m',
  white: '\x1b[97m'
};

function banner() {
  console.log(`
${C.blurple}${C.bold}╔═══════════════════════════════════════════════════════════╗
║             DISCORD RICH PRESENCE STUDIO (RPC)            ║
║           Legitimate, Fast & Zero-Dependency CLI          ║
╚═══════════════════════════════════════════════════════════╝${C.reset}
`);
}

function showHelp() {
  banner();
  console.log(`${C.bold}USAGE:${C.reset}`);
  console.log(`  node cli.js <command> [options]\n`);
  console.log(`${C.bold}COMMANDS:${C.reset}`);
  console.log(`  ${C.cyan}ui${C.reset} [--port <num>]           Start the modern Web UI dashboard (default port: 3377)`);
  console.log(`  ${C.cyan}status${C.reset}                       Check if Discord desktop is running and probe IPC sockets`);
  console.log(`  ${C.cyan}list${C.reset}                         List all available saved presets`);
  console.log(`  ${C.cyan}preset${C.reset} <id-or-name>          Activate a specific preset by ID or name`);
  console.log(`  ${C.cyan}set${C.reset} [options]                Set custom activity directly from terminal flags`);
  console.log(`  ${C.cyan}cycle${C.reset} [--interval <sec>]     Start terminal status cycler rotating through presets`);
  console.log(`  ${C.cyan}interactive${C.reset}                  Launch interactive terminal menu`);
  console.log(`  ${C.cyan}clear${C.reset}                        Clear active presence from Discord\n`);
  console.log(`${C.bold}FLAGS FOR 'set':${C.reset}`);
  console.log(`  --client-id <id>             Discord Application Client ID ${C.yellow}(required)${C.reset}`);
  console.log(`  --details <text>             Top line activity details (max 128 chars)`);
  console.log(`  --state <text>               Bottom line activity state (max 128 chars)`);
  console.log(`  --large-image <key/url>      Large asset key or direct URL`);
  console.log(`  --large-text <text>          Hover text for large image`);
  console.log(`  --small-image <key/url>      Small asset key or direct URL`);
  console.log(`  --small-text <text>          Hover text for small image`);
  console.log(`  --button1 "Label|URL"        Button 1 (e.g. "Website|https://example.com")`);
  console.log(`  --button2 "Label|URL"        Button 2`);
  console.log(`  --timer                      Start elapsed timestamp from now\n`);
  console.log(`${C.bold}EXAMPLES:${C.reset}`);
  console.log(`  node cli.js ui`);
  console.log(`  node cli.js list`);
  console.log(`  node cli.js preset cyberpunk-gaming`);
  console.log(`  node cli.js set --client-id 1100000000000000001 --details "Coding" --state "In VS Code" --timer`);
  console.log(`  node cli.js cycle --interval 20\n`);
}

// Parse argv flags into an object
function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return flags;
}

// Command: status
async function cmdStatus() {
  banner();
  console.log(`${C.bold}Probing Discord IPC Socket...${C.reset}`);
  const activeSocket = await DiscordIPC.findActiveSocket();
  if (activeSocket) {
    console.log(`${C.green}✔ Discord desktop detected!${C.reset}`);
    console.log(`  Active Socket Path: ${C.cyan}${activeSocket}${C.reset}\n`);
  } else {
    console.log(`${C.yellow}⚠ No active Discord IPC socket found.${C.reset}`);
    console.log(`  Make sure Discord desktop is opened and running on your system.`);
    console.log(`  (Note: You can still run 'node cli.js ui' to use the web studio preview mode!)\n`);
  }
}

// Command: list
function cmdList() {
  banner();
  const presetsMgr = new PresetsManager();
  const presets = presetsMgr.getAll();
  console.log(`${C.bold}SAVED PRESETS (${presets.length}):${C.reset}\n`);

  console.log(`${C.dim}--------------------------------------------------------------------------------${C.reset}`);
  console.log(`${C.bold}${'ID'.padEnd(20)} ${'NAME'.padEnd(30)} ${'DETAILS'}${C.reset}`);
  console.log(`${C.dim}--------------------------------------------------------------------------------${C.reset}`);

  presets.forEach(p => {
    const id = p.id.slice(0, 19).padEnd(20);
    const name = p.name.slice(0, 29).padEnd(30);
    const details = p.details ? p.details.slice(0, 28) : '-';
    console.log(`${C.cyan}${id}${C.reset} ${C.white}${name}${C.reset} ${C.gray}${details}${C.reset}`);
  });
  console.log(`${C.dim}--------------------------------------------------------------------------------${C.reset}\n`);
  console.log(`To activate any preset, run: ${C.cyan}node cli.js preset <id>${C.reset}\n`);
}

// Command: preset
async function cmdPreset(targetId) {
  if (!targetId) {
    console.error(`${C.red}Error: Please specify preset ID or name.${C.reset}`);
    console.log(`Run ${C.cyan}node cli.js list${C.reset} to view available presets.`);
    process.exit(1);
  }

  const presetsMgr = new PresetsManager();
  const preset = presetsMgr.getById(targetId);
  if (!preset) {
    console.error(`${C.red}Error: Preset "${targetId}" not found.${C.reset}`);
    process.exit(1);
  }

  banner();
  console.log(`${C.bold}Activating Preset:${C.reset} ${C.cyan}${preset.name}${C.reset}`);
  console.log(`Client ID: ${preset.clientId}`);
  console.log(`Details:   ${preset.details || '-'}`);
  console.log(`State:     ${preset.state || '-'}\n`);

  const ipc = new DiscordIPC({ clientId: preset.clientId });
  try {
    console.log(`${C.gray}Connecting to Discord IPC...${C.reset}`);
    await ipc.connect();
    console.log(`${C.green}✔ Connected to Discord!${C.reset}`);

    ipc.setActivity({
      ...preset,
      startTimestamp: preset.startTimestamp ? Date.now() : undefined
    });

    console.log(`${C.green}${C.bold}✔ Rich Presence successfully applied to your Discord profile!${C.reset}`);
    console.log(`${C.gray}Keeping process open to maintain activity. Press Ctrl+C to exit and clear.${C.reset}\n`);

    // Handle graceful exit
    process.on('SIGINT', () => {
      console.log(`\n${C.yellow}Clearing activity and exiting...${C.reset}`);
      try { ipc.clearActivity(); } catch (e) {}
      ipc.disconnect();
      process.exit(0);
    });
  } catch (err) {
    console.error(`${C.red}Failed to apply presence:${C.reset} ${err.message}`);
    console.log(`Tip: Verify that Discord desktop is running.`);
    process.exit(1);
  }
}

// Command: set
async function cmdSet(flags) {
  banner();
  const clientId = flags['client-id'] || flags['clientId'];
  if (!clientId) {
    console.error(`${C.red}Error: --client-id is required.${C.reset}`);
    process.exit(1);
  }

  const buttons = [];
  ['button1', 'button2'].forEach(bKey => {
    if (flags[bKey]) {
      const [label, url] = flags[bKey].split('|');
      if (label && url) buttons.push({ label: label.trim(), url: url.trim() });
    }
  });

  const activity = {
    details: flags['details'],
    state: flags['state'],
    largeImage: flags['large-image'] || flags['largeImage'],
    largeText: flags['large-text'] || flags['largeText'],
    smallImage: flags['small-image'] || flags['smallImage'],
    smallText: flags['small-text'] || flags['smallText'],
    startTimestamp: flags['timer'] ? Date.now() : undefined,
    buttons
  };

  const ipc = new DiscordIPC({ clientId });
  try {
    console.log(`${C.gray}Connecting to Discord IPC...${C.reset}`);
    await ipc.connect();
    console.log(`${C.green}✔ Connected!${C.reset}`);

    ipc.setActivity(activity);
    console.log(`${C.green}${C.bold}✔ Custom Rich Presence set successfully!${C.reset}`);
    console.log(`${C.gray}Press Ctrl+C to clear and exit.${C.reset}`);

    process.on('SIGINT', () => {
      console.log(`\n${C.yellow}Clearing activity...${C.reset}`);
      try { ipc.clearActivity(); } catch (e) {}
      ipc.disconnect();
      process.exit(0);
    });
  } catch (err) {
    console.error(`${C.red}Error:${C.reset} ${err.message}`);
    process.exit(1);
  }
}

// Command: cycle
async function cmdCycle(flags) {
  banner();
  const presetsMgr = new PresetsManager();
  const all = presetsMgr.getAll();
  const intervalSec = parseInt(flags['interval'], 10) || 30;

  let targetIds = flags['presets'] ? flags['presets'].split(',').map(s => s.trim()) : all.map(p => p.id);
  console.log(`${C.bold}Starting Status Cycler...${C.reset}`);
  console.log(`Rotation Interval: ${C.cyan}${intervalSec}s${C.reset}`);
  console.log(`Presets (${targetIds.length}): ${targetIds.join(', ')}\n`);

  const firstPreset = presetsMgr.getById(targetIds[0]);
  if (!firstPreset) {
    console.error(`${C.red}Error: No valid presets found to cycle.${C.reset}`);
    process.exit(1);
  }

  const ipc = new DiscordIPC({ clientId: firstPreset.clientId });
  try {
    await ipc.connect();
    console.log(`${C.green}✔ Connected to Discord IPC!${C.reset}`);
  } catch (err) {
    console.log(`${C.yellow}⚠ Could not connect to Discord IPC (${err.message}). Simulating cycle rotation in console.${C.reset}`);
  }

  const cycler = new StatusCycler(ipc, presetsMgr);
  cycler.on('cycle', (info) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${C.green}Rotated to:${C.reset} ${C.bold}${info.presetName}${C.reset} (${info.activity.details || 'Active'})`);
  });

  cycler.start(targetIds, intervalSec);
  console.log(`${C.dim}Running... Press Ctrl+C to stop.${C.reset}\n`);

  process.on('SIGINT', () => {
    console.log(`\n${C.yellow}Stopping cycler...${C.reset}`);
    cycler.stop();
    try { ipc.clearActivity(); } catch (e) {}
    ipc.disconnect();
    process.exit(0);
  });
}

// Command: clear
async function cmdClear() {
  banner();
  const ipc = new DiscordIPC({ clientId: '1100000000000000001' });
  try {
    await ipc.connect();
    ipc.clearActivity();
    ipc.disconnect();
    console.log(`${C.green}✔ Rich Presence cleared.${C.reset}\n`);
  } catch (err) {
    console.error(`${C.red}Could not connect to Discord IPC:${C.reset} ${err.message}`);
  }
}

// Command: interactive
async function cmdInteractive() {
  banner();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const prompt = (q) => new Promise(res => rl.question(q, res));

  console.log(`${C.bold}Interactive Quick Setup${C.reset}\n`);
  const presetsMgr = new PresetsManager();
  const presets = presetsMgr.getAll();

  console.log(`Select an option:`);
  console.log(`  [1] Launch Web UI Studio`);
  console.log(`  [2] Pick from saved presets`);
  console.log(`  [3] Check Discord socket status`);
  console.log(`  [4] Exit\n`);

  const choice = await prompt(`${C.cyan}> ${C.reset}`);

  if (choice.trim() === '1') {
    rl.close();
    const server = new RPCServer({ port: 3377 });
    server.start();
    return;
  }

  if (choice.trim() === '2') {
    console.log(`\nAvailable Presets:`);
    presets.forEach((p, idx) => {
      console.log(`  [${idx + 1}] ${p.name} (${p.details || '-'})`);
    });
    const pIdx = await prompt(`\nChoose preset number [1-${presets.length}]: `);
    const chosen = presets[parseInt(pIdx, 10) - 1];
    rl.close();
    if (chosen) {
      cmdPreset(chosen.id);
    } else {
      console.log('Invalid selection.');
    }
    return;
  }

  if (choice.trim() === '3') {
    rl.close();
    await cmdStatus();
    return;
  }

  rl.close();
  console.log('Goodbye!');
}

// Main Dispatcher
async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';
  const flags = parseFlags(args.slice(1));

  switch (cmd.toLowerCase()) {
    case 'ui':
    case 'web':
    case 'start': {
      const port = parseInt(flags['port'], 10) || 3377;
      banner();
      const server = new RPCServer({ port });
      server.start();
      break;
    }
    case 'status':
      await cmdStatus();
      break;
    case 'list':
    case 'ls':
      cmdList();
      break;
    case 'preset':
    case 'load':
      await cmdPreset(args[1]);
      break;
    case 'set':
      await cmdSet(flags);
      break;
    case 'cycle':
    case 'rotate':
      await cmdCycle(flags);
      break;
    case 'clear':
      await cmdClear();
      break;
    case 'interactive':
    case 'menu':
      await cmdInteractive();
      break;
    case 'help':
    case '--help':
    case '-h':
    default:
      showHelp();
      break;
  }
}

main().catch(err => {
  console.error(`${C.red}Fatal Error:${C.reset}`, err.message);
  process.exit(1);
});
