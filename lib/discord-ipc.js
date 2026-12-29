// Discord Local IPC Client (Zero external dependencies)
const net = require('node:net');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const EventEmitter = require('node:events');

const OPCODES = {
  HANDSHAKE: 0,
  FRAME: 1,
  CLOSE: 2,
  PING: 3,
  PONG: 4
};

class DiscordIPC extends EventEmitter {
  constructor(options = {}) {
    super();
    this.clientId = options.clientId || null;
    this.socket = null;
    this.connected = false;
    this.ready = false;
    this.user = null;
    this.currentActivity = null;
    this.buffer = Buffer.alloc(0);
    this.currentPath = null;
  }

  // Discover active Discord IPC socket path across platforms
  static getAvailablePaths() {
    const isWindows = process.platform === 'win32';
    const paths = [];

    if (isWindows) {
      for (let i = 0; i < 10; i++) {
        paths.push(`\\\\?\\pipe\\discord-ipc-${i}`);
      }
      return paths;
    }

    const searchDirs = [
      process.env.XDG_RUNTIME_DIR,
      process.env.TMPDIR,
      process.env.TMP,
      process.env.TEMP,
      '/tmp'
    ].filter(Boolean);

    for (const dir of searchDirs) {
      for (let i = 0; i < 10; i++) {
        paths.push(path.join(dir, `discord-ipc-${i}`));
      }
    }

    return paths;
  }

  // Find the first connectable Discord socket
  static async findActiveSocket() {
    const candidates = DiscordIPC.getAvailablePaths();
    for (const socketPath of candidates) {
      try {
        if (process.platform !== 'win32' && !fs.existsSync(socketPath)) {
          continue;
        }
        const isLive = await new Promise((resolve) => {
          const testSock = net.createConnection(socketPath);
          testSock.once('connect', () => {
            testSock.destroy();
            resolve(true);
          });
          testSock.once('error', () => {
            testSock.destroy();
            resolve(false);
          });
          testSock.setTimeout(250, () => {
            testSock.destroy();
            resolve(false);
          });
        });

        if (isLive) return socketPath;
      } catch (err) {
        // Socket probe ignored
      }
    }
    return null;
  }

  // Connect and perform handshake
  async connect(clientId) {
    if (clientId) this.clientId = clientId;
    if (!this.clientId) {
      throw new Error('Client ID is required to connect to Discord IPC');
    }

    if (this.socket) {
      this.disconnect();
    }

    const socketPath = await DiscordIPC.findActiveSocket();
    if (!socketPath) {
      throw new Error('Discord is not running or no IPC socket found');
    }

    this.currentPath = socketPath;

    return new Promise((resolve, reject) => {
      let isSettled = false;
      const sock = net.createConnection(socketPath);
      this.socket = sock;

      sock.on('connect', () => {
        this.connected = true;
        this.emit('connect', { socketPath });
        this._send(OPCODES.HANDSHAKE, {
          v: 1,
          client_id: this.clientId
        });
      });

      sock.on('data', (chunk) => {
        this._onData(chunk);
      });

      sock.on('error', (err) => {
        if (!isSettled) {
          isSettled = true;
          reject(err);
        }
        this.emit('error', err);
      });

      sock.on('close', () => {
        this.connected = false;
        this.ready = false;
        this.socket = null;
        this.emit('close');
      });

      this.once('ready', (data) => {
        if (!isSettled) {
          isSettled = true;
          resolve(data);
        }
      });
    });
  }

  // Handle incoming socket stream chunks with framing
  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 8) {
      const opcode = this.buffer.readInt32LE(0);
      const length = this.buffer.readInt32LE(4);

      if (this.buffer.length < 8 + length) {
        // Packet incomplete, wait for remaining chunks
        break;
      }

      const payloadRaw = this.buffer.subarray(8, 8 + length);
      this.buffer = this.buffer.subarray(8 + length);

      try {
        const payload = JSON.parse(payloadRaw.toString('utf8'));
        this._handleMessage(opcode, payload);
      } catch (err) {
        this.emit('error', new Error(`Failed to decode IPC packet: ${err.message}`));
      }
    }
  }

  _handleMessage(opcode, payload) {
    switch (opcode) {
      case OPCODES.FRAME:
        if (payload.cmd === 'DISPATCH' && payload.evt === 'READY') {
          this.ready = true;
          this.user = payload.data ? payload.data.user : null;
          this.emit('ready', { user: this.user, raw: payload.data });
        } else if (payload.evt === 'ERROR') {
          this.emit('rpcError', payload.data);
        } else {
          this.emit('message', payload);
        }
        break;
      case OPCODES.PING:
        this._send(OPCODES.PONG, payload);
        break;
      case OPCODES.CLOSE:
        this.disconnect();
        this.emit('close', payload);
        break;
      default:
        this.emit('unknown', { opcode, payload });
        break;
    }
  }

  // Send encoded IPC frame
  _send(opcode, payload) {
    if (!this.socket || this.socket.destroyed) {
      throw new Error('Socket is not connected');
    }

    const payloadBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
    const header = Buffer.alloc(8);
    header.writeInt32LE(opcode, 0);
    header.writeInt32LE(payloadBuffer.length, 4);

    const packet = Buffer.concat([header, payloadBuffer]);
    this.socket.write(packet);
  }

  // Set Rich Presence activity
  setActivity(activity) {
    if (!this.connected || !this.ready) {
      throw new Error('Discord IPC is not ready');
    }

    const formatted = DiscordIPC.formatActivity(activity);
    this.currentActivity = formatted;

    const payload = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: formatted
      },
      nonce: crypto.randomUUID()
    };

    this._send(OPCODES.FRAME, payload);
    this.emit('activityUpdate', formatted);
    return formatted;
  }

  // Clear Rich Presence
  clearActivity() {
    if (!this.connected || !this.ready) {
      return;
    }

    const payload = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: null
      },
      nonce: crypto.randomUUID()
    };

    this.currentActivity = null;
    this._send(OPCODES.FRAME, payload);
    this.emit('activityClear');
  }

  // Validate and format activity according to Discord RPC specs
  static formatActivity(input = {}) {
    if (!input) return null;

    const activity = {};

    if (input.details && typeof input.details === 'string' && input.details.trim()) {
      activity.details = input.details.trim().slice(0, 128);
    }

    if (input.state && typeof input.state === 'string' && input.state.trim()) {
      activity.state = input.state.trim().slice(0, 128);
    }

    // Timestamps: accept Date objects, ms timestamps, or elapsed seconds
    if (input.startTimestamp || input.endTimestamp) {
      activity.timestamps = {};
      if (input.startTimestamp) {
        const start = Number(input.startTimestamp);
        // If milliseconds, convert to seconds if > 1e11
        activity.timestamps.start = start > 1e11 ? Math.floor(start / 1000) : Math.floor(start);
      }
      if (input.endTimestamp) {
        const end = Number(input.endTimestamp);
        activity.timestamps.end = end > 1e11 ? Math.floor(end / 1000) : Math.floor(end);
      }
    }

    // Assets
    if (input.largeImage || input.smallImage) {
      activity.assets = {};
      if (input.largeImage) activity.assets.large_image = String(input.largeImage).trim();
      if (input.largeText) activity.assets.large_text = String(input.largeText).trim().slice(0, 128);
      if (input.smallImage) activity.assets.small_image = String(input.smallImage).trim();
      if (input.smallText) activity.assets.small_text = String(input.smallText).trim().slice(0, 128);
    }

    // Buttons (up to 2 buttons with valid http/https URLs)
    if (Array.isArray(input.buttons) && input.buttons.length > 0) {
      const validButtons = input.buttons
        .filter(btn => btn && btn.label && btn.url && /^https?:\/\//i.test(btn.url))
        .slice(0, 2)
        .map(btn => ({
          label: String(btn.label).trim().slice(0, 32),
          url: String(btn.url).trim()
        }));

      if (validButtons.length > 0) {
        activity.buttons = validButtons;
      }
    }

    // Party size/max
    if (input.partySize && input.partyMax) {
      activity.party = {
        size: [parseInt(input.partySize, 10) || 1, parseInt(input.partyMax, 10) || 1]
      };
      if (input.partyId) activity.party.id = String(input.partyId);
    }

    return activity;
  }

  disconnect() {
    this.connected = false;
    this.ready = false;
    if (this.socket) {
      try {
        this.socket.destroy();
      } catch (err) {
        // Ignored
      }
      this.socket = null;
    }
  }
}

module.exports = { DiscordIPC, OPCODES };
