export const audioCatalog = {
  // Original procedural Web Audio music tracks (Solara Bay: Afterglow original motifs)
  music: {
    'music.solara-main': {
      id: 'music.solara-main',
      name: 'Solara Main Theme',
      type: 'music',
      baseNote: 220, // A3
      style: 'synth-wave',
      bpm: 96,
      volume: 0.16,
      loop: true,
    },
    'music.night-drive': {
      id: 'music.night-drive',
      name: 'Night Drive',
      type: 'music',
      baseNote: 110, // A2
      style: 'chill-wave',
      bpm: 84,
      volume: 0.14,
      loop: true,
    },
    'music.afterglow-pursuit': {
      id: 'music.afterglow-pursuit',
      name: 'Afterglow Pursuit',
      type: 'music',
      baseNote: 146.83, // D3
      style: 'pursuit-pulse',
      bpm: 124,
      volume: 0.17,
      loop: true,
    },
  },

  // Original procedural radio stations with subtitled host cues
  radio: {
    'radio.solara-fm': {
      id: 'radio.solara-fm',
      name: 'Solara FM',
      type: 'radio',
      genre: 'synth-pop',
      baseNote: 261.63, // C4
      volume: 0.14,
      loop: true,
      cues: [
        { speaker: 'SOLARA FM · DJ VERA', text: 'Evening breeze off the bay — keep your headlights crisp on Sunset Strip.', duration: 4.5 },
        { speaker: 'SOLARA FM · DJ VERA', text: 'Traffic clearing along Marina Crescent. Stay sharp out there, Solara.', duration: 4.5 },
      ],
    },
    'radio.marina-waves': {
      id: 'radio.marina-waves',
      name: 'Marina Waves',
      type: 'radio',
      genre: 'ambient',
      baseNote: 196, // G3
      volume: 0.12,
      loop: true,
      cues: [
        { speaker: 'MARINA WAVES', text: 'Low tide drift across Coral Keys — calm waters tonight.', duration: 4.2 },
        { speaker: 'MARINA WAVES', text: 'Late harbor ferry docking at Pier Three in ten minutes.', duration: 4.2 },
      ],
    },
    'radio.coastal-rock': {
      id: 'radio.coastal-rock',
      name: 'Coastal Rock',
      type: 'radio',
      genre: 'rock',
      baseNote: 146.83, // D3
      volume: 0.15,
      loop: true,
      cues: [
        { speaker: 'COASTAL ROCK · MARCO', text: 'Overdrive guitars all the way to Sunfield Airstrip — turn it up.', duration: 4.5 },
        { speaker: 'COASTAL ROCK · MARCO', text: 'Watch the crosswind on the coastal causeway tonight.', duration: 4.0 },
      ],
    },
  },

  // Ambience zones (spatial & district/time-of-day loops)
  ambience: {
    'ambience.city-day': {
      id: 'ambience.city-day',
      name: 'City Day',
      type: 'ambience',
      position: [0, 0, 0],
      radius: 220,
      volume: 0.065,
      freq: 92,
      loop: true,
    },
    'ambience.marina-night': {
      id: 'ambience.marina-night',
      name: 'Marina Waterfront',
      type: 'ambience',
      position: [-126, 0, 0],
      radius: 150,
      volume: 0.08,
      freq: 138,
      loop: true,
    },
    'ambience.traffic-hum': {
      id: 'ambience.traffic-hum',
      name: 'Traffic Hum',
      type: 'ambience',
      position: [15, 0, 0],
      radius: 240,
      volume: 0.055,
      freq: 74,
      loop: true,
    },
    'ambience.coastal-gulls': {
      id: 'ambience.coastal-gulls',
      name: 'Coastal Seagulls & Surf',
      type: 'ambience',
      position: [-136, 4, -20],
      radius: 165,
      volume: 0.055,
      freq: 185,
      loop: true,
    },
    'ambience.distant-siren': {
      id: 'ambience.distant-siren',
      name: 'Distant City Sirens',
      type: 'ambience',
      position: [55, 0, -45],
      radius: 220,
      volume: 0.04,
      freq: 420,
      loop: true,
    },
  },

  // Surface footstep synthesis profiles
  footsteps: {
    concrete: { baseFreq: 165, clickFreq: 980, decay: 0.055, noiseGain: 0.045, toneGain: 0.032 },
    sand: { baseFreq: 105, clickFreq: 480, decay: 0.085, noiseGain: 0.065, toneGain: 0.015 },
    grass: { baseFreq: 120, clickFreq: 620, decay: 0.072, noiseGain: 0.052, toneGain: 0.02 },
    wood: { baseFreq: 138, clickFreq: 740, decay: 0.068, noiseGain: 0.034, toneGain: 0.055 },
    metal: { baseFreq: 295, clickFreq: 1560, decay: 0.09, noiseGain: 0.03, toneGain: 0.062 },
  },

  // Reverb zones for interiors & tunnels
  reverbZones: {
    outdoor: { id: 'outdoor', wetGain: 0.04, duration: 0.25, decay: 3.2 },
    interior: { id: 'interior', wetGain: 0.28, duration: 0.75, decay: 2.1 },
    tunnel: { id: 'tunnel', wetGain: 0.44, duration: 1.25, decay: 1.65 },
  },

  // SFX definitions
  sfx: {
    'sfx.melee-hit': { type: 'sfx', volume: 0.2 },
    'sfx.melee-miss': { type: 'sfx', volume: 0.1 },
    'sfx.vehicle-crash': { type: 'sfx', volume: 0.25 },
    'sfx.ui-select': { type: 'sfx', volume: 0.08 },
    'sfx.gunshot-pistol': { type: 'sfx', volume: 0.18 },
    'sfx.gunshot-smg': { type: 'sfx', volume: 0.15 },
    'sfx.gunshot-rifle': { type: 'sfx', volume: 0.22 },
  },

  // Complete 8-bus audio architecture (worldSfx + legacy sfx alias)
  buses: {
    master: { name: 'Master', defaultVolume: 1.0, muted: false },
    music: { name: 'Music', defaultVolume: 1.0, muted: false },
    radio: { name: 'Radio', defaultVolume: 0.75, muted: false },
    ambience: { name: 'Ambience', defaultVolume: 1.0, muted: false },
    worldSfx: { name: 'World SFX', defaultVolume: 1.0, muted: false },
    vehicle: { name: 'Vehicle', defaultVolume: 1.0, muted: false },
    voice: { name: 'Voice', defaultVolume: 1.0, muted: false },
    ui: { name: 'UI', defaultVolume: 1.0, muted: false },
  },

  // Mix presets
  presets: {
    normal: { master: 1.0, music: 1.0, radio: 0.75, ambience: 1.0, worldSfx: 1.0, vehicle: 1.0, voice: 1.0, ui: 1.0 },
    radioOnly: { master: 1.0, music: 0.0, radio: 1.0, ambience: 0.35, worldSfx: 1.0, vehicle: 1.0, voice: 1.0, ui: 1.0 },
    musicOnly: { master: 1.0, music: 1.0, radio: 0.0, ambience: 0.25, worldSfx: 1.0, vehicle: 1.0, voice: 1.0, ui: 1.0 },
    silent: { master: 0.0, music: 0.0, radio: 0.0, ambience: 0.0, worldSfx: 0.0, vehicle: 0.0, voice: 0.0, ui: 0.0 },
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
  const canonical = busId === 'sfx' ? 'worldSfx' : busId;
  return audioCatalog.buses[canonical] || null;
}

export function getPreset(presetId) {
  return audioCatalog.presets[presetId] || null;
}

export function getFootstepProfile(surface = 'concrete') {
  return audioCatalog.footsteps[surface] || audioCatalog.footsteps.concrete;
}

export function getReverbZone(zoneId = 'outdoor') {
  return audioCatalog.reverbZones[zoneId] || audioCatalog.reverbZones.outdoor;
}
