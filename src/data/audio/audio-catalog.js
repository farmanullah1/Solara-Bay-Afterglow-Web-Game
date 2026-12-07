export const audioCatalog = {
  // Original music tracks (procedural, no external assets)
  music: {
    'music.solara-main': {
      id: 'music.solara-main',
      name: 'Solara Main Theme',
      type: 'music',
      baseNote: 220, // A3
      style: 'synth-wave',
      bpm: 96,
      volume: 0.18,
      loop: true,
    },
    'music.night-drive': {
      id: 'music.night-drive',
      name: 'Night Drive',
      type: 'music',
      baseNote: 110, // A2
      style: 'chill-wave',
      bpm: 84,
      volume: 0.16,
      loop: true,
    },
  },

  // Radio stations (procedural)
  radio: {
    'radio.solara-fm': {
      id: 'radio.solara-fm',
      name: 'Solara FM',
      type: 'radio',
      genre: 'synth-pop',
      baseNote: 261.63, // C4
      volume: 0.14,
      loop: true,
    },
    'radio.marina-waves': {
      id: 'radio.marina-waves',
      name: 'Marina Waves',
      type: 'radio',
      genre: 'ambient',
      baseNote: 196, // G3
      volume: 0.12,
      loop: true,
    },
    'radio.coastal-rock': {
      id: 'radio.coastal-rock',
      name: 'Coastal Rock',
      type: 'radio',
      genre: 'rock',
      baseNote: 146.83, // D3
      volume: 0.16,
      loop: true,
    },
  },

  // Ambience zones (spatial, positional)
  ambience: {
    'ambience.city-day': {
      id: 'ambience.city-day',
      name: 'City Day',
      type: 'ambience',
      position: [0, 0, 0],
      radius: 200,
      volume: 0.08,
      loop: true,
    },
    'ambience.marina-night': {
      id: 'ambience.marina-night',
      name: 'Marina Night',
      type: 'ambience',
      position: [-150, 0, -100],
      radius: 120,
      volume: 0.1,
      loop: true,
    },
    'ambience.traffic-hum': {
      id: 'ambience.traffic-hum',
      name: 'Traffic Hum',
      type: 'ambience',
      position: [0, 0, 0],
      radius: 252,
      volume: 0.06,
      loop: true,
    },
  },

  // SFX definitions
  sfx: {
    'sfx.melee-hit': { type: 'sfx', volume: 0.2 },
    'sfx.melee-miss': { type: 'sfx', volume: 0.1 },
    'sfx.vehicle-crash': { type: 'sfx', volume: 0.25 },
    'sfx.ui-select': { type: 'sfx', volume: 0.08 },
  },

  // Audio bus configuration
  buses: {
    music: { name: 'Music', defaultVolume: 1.0, muted: false },
    radio: { name: 'Radio', defaultVolume: 1.0, muted: false },
    ambience: { name: 'Ambience', defaultVolume: 1.0, muted: false },
    sfx: { name: 'SFX', defaultVolume: 1.0, muted: false },
    vehicle: { name: 'Vehicle', defaultVolume: 1.0, muted: false },
    ui: { name: 'UI', defaultVolume: 1.0, muted: false },
  },

  // Mix presets
  presets: {
    normal: { music: 1.0, radio: 0.0, ambience: 1.0, sfx: 1.0, vehicle: 1.0, ui: 1.0 },
    radioOnly: { music: 0.0, radio: 1.0, ambience: 0.3, sfx: 1.0, vehicle: 1.0, ui: 1.0 },
    musicOnly: { music: 1.0, radio: 0.0, ambience: 0.2, sfx: 1.0, vehicle: 1.0, ui: 1.0 },
    silent: { music: 0.0, radio: 0.0, ambience: 0.0, sfx: 0.0, vehicle: 0.0, ui: 0.0 },
  },
};

export function getAudioCatalog() {
  return audioCatalog;
}

export function getMusic(trackId) {
  return audioCatalog.music[trackId] || null;
}

export function getRadio(stationId) {
  return audioCatalog.radio[stationId] || null;
}

export function getAmbience(zoneId) {
  return audioCatalog.ambience[zoneId] || null;
}

export function getBus(busId) {
  return audioCatalog.buses[busId] || null;
}

export function getPreset(presetId) {
  return audioCatalog.presets[presetId] || null;
}
