// Status Cycler & Rotator for Discord RPC Suite
const EventEmitter = require('node:events');

class StatusCycler extends EventEmitter {
  constructor(ipcClient, presetsManager) {
    super();
    this.ipc = ipcClient;
    this.presets = presetsManager;
    this.timer = null;
    this.active = false;
    this.intervalSeconds = 30;
    this.presetIds = [];
    this.currentIndex = 0;
    this.counter = 0;
    this.startTime = Date.now();
  }

  interpolate(str) {
    if (typeof str !== 'string') return str;
    const now = new Date();
    const uptimeSec = Math.floor((Date.now() - this.startTime) / 1000);
    const hours = Math.floor(uptimeSec / 3600);
    const minutes = Math.floor((uptimeSec % 3600) / 60);
    const seconds = uptimeSec % 60;
    const uptimeStr = `${hours}h ${minutes}m ${seconds}s`;

    return str
      .replace(/{time}/gi, now.toLocaleTimeString())
      .replace(/{date}/gi, now.toLocaleDateString())
      .replace(/{uptime}/gi, uptimeStr)
      .replace(/{counter}/gi, String(this.counter));
  }

  applyPreset(preset) {
    if (!preset) return;

    this.counter++;
    const activity = {
      details: this.interpolate(preset.details),
      state: this.interpolate(preset.state),
      largeImage: preset.largeImage,
      largeText: this.interpolate(preset.largeText),
      smallImage: preset.smallImage,
      smallText: this.interpolate(preset.smallText),
      buttons: preset.buttons,
      startTimestamp: preset.startTimestamp ? (preset.startTimestamp === true ? Date.now() : preset.startTimestamp) : undefined
    };

    if (this.ipc.connected && this.ipc.ready) {
      this.ipc.setActivity(activity);
    }

    this.emit('cycle', {
      presetId: preset.id,
      presetName: preset.name,
      index: this.currentIndex,
      activity
    });
  }

  start(presetIds = [], intervalSeconds = 30) {
    this.stop();
    this.presetIds = presetIds.length > 0 ? presetIds : this.presets.getAll().map(p => p.id);
    if (this.presetIds.length === 0) {
      throw new Error('No presets available to cycle');
    }

    this.intervalSeconds = Math.max(5, parseInt(intervalSeconds, 10) || 30);
    this.active = true;
    this.currentIndex = 0;
    this.startTime = Date.now();

    // Apply first preset immediately
    const firstPreset = this.presets.getById(this.presetIds[this.currentIndex]);
    if (firstPreset) {
      this.applyPreset(firstPreset);
    }

    this.timer = setInterval(() => {
      this.currentIndex = (this.currentIndex + 1) % this.presetIds.length;
      const nextPreset = this.presets.getById(this.presetIds[this.currentIndex]);
      if (nextPreset) {
        this.applyPreset(nextPreset);
      }
    }, this.intervalSeconds * 1000);

    this.emit('started', {
      presets: this.presetIds,
      interval: this.intervalSeconds
    });
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.active = false;
    this.emit('stopped');
  }

  getStatus() {
    return {
      active: this.active,
      intervalSeconds: this.intervalSeconds,
      presetIds: this.presetIds,
      currentIndex: this.currentIndex,
      currentPreset: this.presetIds[this.currentIndex] ? this.presets.getById(this.presetIds[this.currentIndex]) : null
    };
  }
}

module.exports = { StatusCycler };
