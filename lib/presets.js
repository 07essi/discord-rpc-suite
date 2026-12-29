// Presets Manager for Discord RPC Suite
const fs = require('node:fs');
const path = require('node:path');

const PRESETS_FILE = path.join(__dirname, '..', 'config', 'presets.json');

const DEFAULT_PRESETS = [
  {
    id: 'cyberpunk-gaming',
    name: 'Gaming: Cyberpunk 2077',
    clientId: '1100000000000000001',
    details: 'Night City Legend',
    state: 'Exploring Dogtown (Level 60)',
    startTimestamp: true, // Auto set to current time
    largeImage: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=512&auto=format&fit=crop&q=80',
    largeText: 'Cyberpunk 2077: Phantom Liberty',
    smallImage: 'https://cdn-icons-png.flaticon.com/512/808/808439.png',
    smallText: 'Very Hard Difficulty',
    buttons: [
      { label: 'View Steam Store', url: 'https://store.steampowered.com/app/1091500/' },
      { label: 'Build Guide', url: 'https://cyberpunk.fandom.com/' }
    ]
  },
  {
    id: 'coding-antigravity',
    name: 'Development: Antigravity IDE',
    clientId: '1100000000000000002',
    details: 'Engineering Agentic Systems',
    state: 'Refactoring Core Engine (99.8% Test Pass)',
    startTimestamp: true,
    largeImage: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=512&auto=format&fit=crop&q=80',
    largeText: 'AI Pair Programming',
    smallImage: 'https://cdn-icons-png.flaticon.com/512/919/919852.png',
    smallText: 'Node.js & Python Engine',
    buttons: [
      { label: 'Project GitHub', url: 'https://github.com/' },
      { label: 'Documentation', url: 'https://developer.mozilla.org/' }
    ]
  },
  {
    id: 'lofi-beats',
    name: 'Music: Lo-Fi Chill Beats',
    clientId: '1100000000000000003',
    details: 'Listening to Midnight Melodies',
    state: 'Track: 2 A.M. Rain & Coffee',
    startTimestamp: true,
    largeImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=512&auto=format&fit=crop&q=80',
    largeText: 'Lofi Hip Hop Radio',
    smallImage: 'https://cdn-icons-png.flaticon.com/512/727/727218.png',
    smallText: 'Paused at 03:45',
    buttons: [
      { label: 'Listen on Spotify', url: 'https://open.spotify.com/' },
      { label: 'YouTube Stream', url: 'https://www.youtube.com/' }
    ]
  },
  {
    id: 'streaming-live',
    name: 'Streaming: Live Broadcast',
    clientId: '1100000000000000004',
    details: 'Live Streaming Interactive Games',
    state: 'Chatting with 450 Viewers',
    startTimestamp: true,
    largeImage: 'https://images.unsplash.com/photo-1561731216-c3a4d99437d5?w=512&auto=format&fit=crop&q=80',
    largeText: 'Streaming Live in 1080p60',
    smallImage: 'https://cdn-icons-png.flaticon.com/512/5968/5968819.png',
    smallText: 'Twitch Partner',
    buttons: [
      { label: 'Watch Live', url: 'https://www.twitch.tv/' },
      { label: 'Join Community Discord', url: 'https://discord.gg/' }
    ]
  },
  {
    id: 'vr-meta-quest',
    name: 'VR: Roomscale Sandbox',
    clientId: '1100000000000000005',
    details: 'Virtual Reality Immersion',
    state: 'Tracking: 6-DoF Roomscale (120 FPS)',
    startTimestamp: true,
    largeImage: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?w=512&auto=format&fit=crop&q=80',
    largeText: 'SteamVR / Meta Quest 3',
    smallImage: 'https://cdn-icons-png.flaticon.com/512/3081/3081329.png',
    smallText: 'Battery 94% | Wi-Fi 6E',
    buttons: [
      { label: 'SteamVR Hub', url: 'https://store.steampowered.com/app/250820/SteamVR/' },
      { label: 'Discord Overlay', url: 'https://discord.com/' }
    ]
  }
];

class PresetsManager {
  constructor(filePath = PRESETS_FILE) {
    this.filePath = filePath;
    this.presets = [];
    this.init();
  }

  init() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        this.presets = JSON.parse(raw);
      } else {
        this.presets = DEFAULT_PRESETS;
        this.save();
      }
    } catch (err) {
      this.presets = DEFAULT_PRESETS;
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.presets, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('Failed to save presets:', err.message);
      return false;
    }
  }

  getAll() {
    return this.presets;
  }

  getById(id) {
    return this.presets.find(p => p.id === id || p.name.toLowerCase() === id.toLowerCase());
  }

  savePreset(presetData) {
    if (!presetData.name) {
      throw new Error('Preset name is required');
    }

    const id = presetData.id || presetData.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const existingIndex = this.presets.findIndex(p => p.id === id);

    const preset = {
      ...presetData,
      id,
      updatedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      this.presets[existingIndex] = preset;
    } else {
      this.presets.push(preset);
    }

    this.save();
    return preset;
  }

  deletePreset(id) {
    const prevLength = this.presets.length;
    this.presets = this.presets.filter(p => p.id !== id);
    if (this.presets.length !== prevLength) {
      this.save();
      return true;
    }
    return false;
  }
}

module.exports = { PresetsManager, DEFAULT_PRESETS };
