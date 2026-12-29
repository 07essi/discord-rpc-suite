// Discord RPC Suite Web Server & REST API (Zero external dependencies)
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { DiscordIPC } = require('./lib/discord-ipc');
const { PresetsManager } = require('./lib/presets');
const { StatusCycler } = require('./lib/cycler');

class RPCServer {
  constructor(options = {}) {
    this.port = options.port || 3377;
    this.ipc = new DiscordIPC();
    this.presets = new PresetsManager();
    this.cycler = new StatusCycler(this.ipc, this.presets);
    this.sseClients = new Set();
    this.logs = [];
    this.mockMode = false;
    this.mockPresence = null;

    this._setupIpcEvents();
  }

  log(msg, type = 'info') {
    const entry = {
      timestamp: new Date().toLocaleTimeString(),
      text: msg,
      type
    };
    this.logs.unshift(entry);
    if (this.logs.length > 100) this.logs.pop();
    this.broadcastSSE('log', entry);
    console.log(`[${entry.type.toUpperCase()}] ${msg}`);
  }

  broadcastSSE(event, data) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of this.sseClients) {
      try {
        res.write(payload);
      } catch (err) {
        this.sseClients.delete(res);
      }
    }
  }

  _setupIpcEvents() {
    this.ipc.on('connect', (info) => {
      this.log(`Connected to Discord IPC: ${info.socketPath}`, 'success');
      this.broadcastStatus();
    });

    this.ipc.on('ready', (data) => {
      const tag = data.user ? `${data.user.username}#${data.user.discriminator || '0000'}` : 'User';
      this.log(`Discord RPC Ready! Authenticated as ${tag}`, 'success');
      this.broadcastStatus();
    });

    this.ipc.on('error', (err) => {
      this.log(`Discord IPC Error: ${err.message}`, 'error');
      this.broadcastStatus();
    });

    this.ipc.on('close', () => {
      this.log('Discord IPC connection closed', 'warning');
      this.broadcastStatus();
    });

    this.ipc.on('activityUpdate', (act) => {
      this.log(`Rich Presence updated: "${act.details || act.state || 'Active'}"`, 'info');
      this.broadcastStatus();
    });

    this.ipc.on('activityClear', () => {
      this.log('Rich Presence cleared', 'info');
      this.broadcastStatus();
    });

    this.cycler.on('cycle', (cycleInfo) => {
      this.log(`Cycle rotated to preset: "${cycleInfo.presetName}"`, 'info');
      this.broadcastSSE('cycle', cycleInfo);
      this.broadcastStatus();
    });
  }

  getStatus() {
    return {
      connected: this.ipc.connected,
      ready: this.ipc.ready,
      user: this.ipc.user,
      clientId: this.ipc.clientId,
      socketPath: this.ipc.currentPath,
      currentActivity: this.mockMode ? this.mockPresence : this.ipc.currentActivity,
      mockMode: this.mockMode,
      cycler: this.cycler.getStatus()
    };
  }

  broadcastStatus() {
    this.broadcastSSE('status', this.getStatus());
  }

  start() {
    const publicDir = path.join(__dirname, 'public');

    const mimeTypes = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon'
    };

    const server = http.createServer(async (req, res) => {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = parsedUrl.pathname;

      // Enable CORS for API
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        return res.end();
      }

      // Helper to parse JSON body
      const getJsonBody = () => new Promise((resolve, reject) => {
        let data = '';
        req.on('data', chunk => { data += chunk; });
        req.on('end', () => {
          if (!data) return resolve({});
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error('Invalid JSON'));
          }
        });
      });

      // Helper to respond JSON
      const jsonResponse = (code, payload) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
      };

      // --- API ROUTES ---

      // Server-Sent Events for real-time reactivity
      if (pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        });
        this.sseClients.add(res);
        req.on('close', () => this.sseClients.delete(res));
        res.write(`event: status\ndata: ${JSON.stringify(this.getStatus())}\n\n`);
        return;
      }

      // GET /api/status
      if (pathname === '/api/status' && req.method === 'GET') {
        return jsonResponse(200, { success: true, status: this.getStatus(), logs: this.logs });
      }

      // POST /api/connect
      if (pathname === '/api/connect' && req.method === 'POST') {
        try {
          const body = await getJsonBody();
          const clientId = body.clientId;
          if (!clientId) {
            return jsonResponse(400, { error: 'Client ID is required' });
          }

          try {
            await this.ipc.connect(clientId);
            this.mockMode = false;
            return jsonResponse(200, { success: true, message: 'Connected to Discord IPC', status: this.getStatus() });
          } catch (ipcErr) {
            this.log(`Could not bind to local Discord socket (${ipcErr.message}). Enabled Mock/Preview Mode.`, 'warning');
            this.mockMode = true;
            this.ipc.clientId = clientId;
            this.ipc.ready = true;
            this.ipc.user = { username: 'DiscordUser', discriminator: '0001', id: clientId };
            this.broadcastStatus();
            return jsonResponse(200, {
              success: true,
              mock: true,
              message: 'Discord client not active locally; Mock Preview Mode enabled.',
              status: this.getStatus()
            });
          }
        } catch (err) {
          return jsonResponse(500, { error: err.message });
        }
      }

      // POST /api/disconnect
      if (pathname === '/api/disconnect' && req.method === 'POST') {
        this.cycler.stop();
        this.ipc.disconnect();
        this.mockMode = false;
        this.mockPresence = null;
        this.broadcastStatus();
        return jsonResponse(200, { success: true, message: 'Disconnected' });
      }

      // POST /api/presence
      if (pathname === '/api/presence' && req.method === 'POST') {
        try {
          const body = await getJsonBody();
          if (this.mockMode) {
            this.mockPresence = DiscordIPC.formatActivity(body);
            this.broadcastStatus();
            this.log(`Preview Presence updated: "${this.mockPresence.details || 'Active'}"`, 'info');
            return jsonResponse(200, { success: true, activity: this.mockPresence, mock: true });
          }

          if (!this.ipc.connected || !this.ipc.ready) {
            // Attempt auto-connect if clientId provided
            if (body.clientId) {
              await this.ipc.connect(body.clientId);
            } else {
              return jsonResponse(400, { error: 'Discord IPC is not connected. Connect first with your Client ID.' });
            }
          }

          const act = this.ipc.setActivity(body);
          return jsonResponse(200, { success: true, activity: act });
        } catch (err) {
          return jsonResponse(400, { error: err.message });
        }
      }

      // DELETE /api/presence
      if (pathname === '/api/presence' && req.method === 'DELETE') {
        if (this.mockMode) {
          this.mockPresence = null;
          this.broadcastStatus();
          return jsonResponse(200, { success: true, message: 'Preview presence cleared' });
        }
        this.ipc.clearActivity();
        return jsonResponse(200, { success: true, message: 'Presence cleared' });
      }

      // GET /api/presets
      if (pathname === '/api/presets' && req.method === 'GET') {
        return jsonResponse(200, { presets: this.presets.getAll() });
      }

      // POST /api/presets
      if (pathname === '/api/presets' && req.method === 'POST') {
        try {
          const body = await getJsonBody();
          const saved = this.presets.savePreset(body);
          this.log(`Preset saved: "${saved.name}"`, 'success');
          return jsonResponse(200, { success: true, preset: saved });
        } catch (err) {
          return jsonResponse(400, { error: err.message });
        }
      }

      // DELETE /api/presets/:id
      if (pathname.startsWith('/api/presets/') && req.method === 'DELETE') {
        const id = pathname.replace('/api/presets/', '');
        const ok = this.presets.deletePreset(id);
        if (ok) {
          this.log(`Preset deleted: ${id}`, 'info');
          return jsonResponse(200, { success: true });
        }
        return jsonResponse(404, { error: 'Preset not found' });
      }

      // POST /api/presets/:id/apply
      if (pathname.startsWith('/api/presets/') && pathname.endsWith('/apply') && req.method === 'POST') {
        const id = pathname.replace('/api/presets/', '').replace('/apply', '');
        const preset = this.presets.getById(id);
        if (!preset) {
          return jsonResponse(404, { error: 'Preset not found' });
        }

        try {
          if (!this.ipc.connected && !this.mockMode) {
            try {
              await this.ipc.connect(preset.clientId);
            } catch (cErr) {
              this.mockMode = true;
              this.ipc.ready = true;
            }
          }

          if (this.mockMode) {
            this.mockPresence = DiscordIPC.formatActivity({
              ...preset,
              startTimestamp: preset.startTimestamp ? Date.now() : undefined
            });
            this.broadcastStatus();
            return jsonResponse(200, { success: true, preset, mock: true });
          }

          const act = this.ipc.setActivity({
            ...preset,
            startTimestamp: preset.startTimestamp ? Date.now() : undefined
          });
          return jsonResponse(200, { success: true, activity: act });
        } catch (err) {
          return jsonResponse(400, { error: err.message });
        }
      }

      // POST /api/cycler/start
      if (pathname === '/api/cycler/start' && req.method === 'POST') {
        try {
          const body = await getJsonBody();
          this.cycler.start(body.presetIds, body.intervalSeconds);
          this.broadcastStatus();
          return jsonResponse(200, { success: true, cycler: this.cycler.getStatus() });
        } catch (err) {
          return jsonResponse(400, { error: err.message });
        }
      }

      // POST /api/cycler/stop
      if (pathname === '/api/cycler/stop' && req.method === 'POST') {
        this.cycler.stop();
        this.broadcastStatus();
        return jsonResponse(200, { success: true, cycler: this.cycler.getStatus() });
      }

      // --- STATIC FILES ---
      let reqPath = pathname === '/' ? '/index.html' : pathname;
      const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
      const filePath = path.join(publicDir, safePath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        return fs.createReadStream(filePath).pipe(res);
      }

      // 404 Fallback
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
    });

    server.listen(this.port, () => {
      console.log(`\n======================================================`);
      console.log(`🚀 Discord RPC Suite UI running at: http://localhost:${this.port}`);
      console.log(`======================================================\n`);
    });

    return server;
  }
}

// Allow direct run: node server.js
if (require.main === module) {
  const port = process.env.PORT || 3377;
  const server = new RPCServer({ port });
  server.start();
}

module.exports = { RPCServer };
