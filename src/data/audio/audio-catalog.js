export const RADIO_STATION_LIST = Object.freeze([
  'none',
  'radio.wave-85',
  'radio.neon-drive',
  'radio.sunset-shred',
  'radio.mirage-beat',
  'radio.fuego-107',
]);

export const RADIO_STATION_LABELS = Object.freeze({
  none: 'OFF',
  'radio.wave-85': 'WAVE 85 FM · SYNTH-POP',
  'radio.neon-drive': 'NEON DRIVE 93.7 · SYNTHWAVE',
  'radio.sunset-shred': 'SUNSET SHRED 104 · GLAM',
  'radio.mirage-beat': 'MIRAGE BEAT 98 · HIP-HOP',
  'radio.fuego-107': 'FUEGO 107 FM · FREESTYLE',
  'radio.solara-fm': 'WAVE 85 FM',
  'radio.marina-waves': 'FUEGO 107 FM',
  'radio.coastal-rock': 'SUNSET SHRED 104',
});

export const SATIRICAL_ADS_1985 = [
  {
    speaker: 'AD · BRICK PHONE 3000',
    kind: 'commercial',
    text: 'Now only 4 pounds! Make calls from your speedboat or your probation hearing with the Brick Phone 3000!',
    duration: 5.0,
  },
  {
    speaker: 'AD · PASTELLON HAIRSPRAY',
    kind: 'commercial',
    text: 'Pastellon Aqua-Shield: holds your mullet steady at 140 MPH in a topless Cheetah Turbo! Ozone sold separately.',
    duration: 5.2,
  },
  {
    speaker: 'AD · VICE-TAN SPF 2',
    kind: 'commercial',
    text: 'Why block the sun when you can bake in neon? Vice-Tan SPF 2 — smell like coconut, shine like vinyl!',
    duration: 4.8,
  },
  {
    speaker: 'AD · GATOR MIST TOURS',
    kind: 'commercial',
    text: 'Gator Mist Airboat Tours: lose the cops AND your luggage in our scenic eastern swamp! Bring exact change.',
    duration: 5.0,
  },
];

export const audioCatalog = {
  // Original procedural Web Audio music tracks (1985 Palm Mirage motifs)
  music: {
    'music.solara-main': {
      id: 'music.solara-main',
      name: 'Palm Mirage Main Theme',
      type: 'music',
      baseNote: 220, // A3
      style: 'synth-wave',
      bpm: 108,
      volume: 0.16,
      loop: true,
    },
    'music.night-drive': {
      id: 'music.night-drive',
      name: 'Ocean Mirage Midnight',
      type: 'music',
      baseNote: 110, // A2
      style: 'chill-wave',
      bpm: 88,
      volume: 0.14,
      loop: true,
    },
    'music.afterglow-pursuit': {
      id: 'music.afterglow-pursuit',
      name: 'Neon Syndicate Pursuit',
      type: 'music',
      baseNote: 146.83, // D3
      style: 'pursuit-pulse',
      bpm: 132,
      volume: 0.17,
      loop: true,
    },
  },

  // 1985 Palm Mirage procedural radio stations (4 primary + legacy aliases)
  radio: {
    'radio.wave-85': {
      id: 'radio.wave-85',
      name: 'Wave 85 FM',
      type: 'radio',
      genre: 'synth-pop',
      dj: 'DJ ROXANNE',
      baseNote: 261.63, // C4
      bassNote: 65.41, // C2
      bpm: 118,
      volume: 0.14,
      loop: true,
      cues: [
        { speaker: 'WAVE 85 FM · DJ ROXANNE', kind: 'banter', text: '1985 never sounded so neon, Palm Mirage! Keep the shoulder pads tall on Ocean Drive.', duration: 4.8 },
        SATIRICAL_ADS_1985[0],
        { speaker: 'WAVE 85 FM · DJ ROXANNE', kind: 'banter', text: 'Someone boosted a Cheetah Turbo down at Breakwater Docks — cops are chasing tail-lights!', duration: 4.8 },
        SATIRICAL_ADS_1985[1],
      ],
    },
    'radio.neon-drive': {
      id: 'radio.neon-drive',
      name: 'Neon Drive 93.7 FM',
      type: 'radio',
      genre: 'synthwave-electro',
      dj: 'KAI VOLTAGE',
      baseNote: 130.81, // C3
      bassNote: 65.41, // C2
      bpm: 126,
      volume: 0.15,
      loop: true,
      cues: [
        { speaker: 'NEON DRIVE 93.7 · KAI VOLTAGE', kind: 'banter', text: 'Midnight grid engaged across the causeway — pure analog arpeggios and 80s electro voltage till sunrise.', duration: 4.9 },
        SATIRICAL_ADS_1985[2],
        { speaker: 'NEON DRIVE 93.7 · KAI VOLTAGE', kind: 'banter', text: 'Turbo boost active on Ocean Mirage Strip! Keep those pop-up headlights aimed at the horizon.', duration: 4.8 },
        SATIRICAL_ADS_1985[0],
      ],
    },
    'radio.sunset-shred': {
      id: 'radio.sunset-shred',
      name: 'Sunset Shred 104',
      type: 'radio',
      genre: 'glam-metal',
      dj: 'BLAZE VANCE',
      baseNote: 146.83, // D3
      bassNote: 73.42, // D2
      bpm: 136,
      volume: 0.15,
      loop: true,
      cues: [
        { speaker: 'SUNSET SHRED 104 · BLAZE VANCE', kind: 'banter', text: 'Crank the twin-cam V8 and shred past Palm Mall — spandex optional, attitude mandatory!', duration: 4.8 },
        SATIRICAL_ADS_1985[2],
        { speaker: 'SUNSET SHRED 104 · BLAZE VANCE', kind: 'banter', text: 'Double-header tonight at Club Mirage! No badge, no problem!', duration: 4.5 },
        SATIRICAL_ADS_1985[0],
      ],
    },
    'radio.mirage-beat': {
      id: 'radio.mirage-beat',
      name: 'Mirage Beat 98',
      type: 'radio',
      genre: 'hip-hop',
      dj: 'MC TURBO',
      baseNote: 110.0, // A2
      bassNote: 55.0, // A1
      bpm: 102,
      volume: 0.15,
      loop: true,
      cues: [
        { speaker: 'MIRAGE BEAT 98 · MC TURBO', kind: 'banter', text: '808 boombox rattling the Havana Quarter! Respect to the street hustlers cashing deeds tonight.', duration: 4.8 },
        SATIRICAL_ADS_1985[1],
        { speaker: 'MIRAGE BEAT 98 · MC TURBO', kind: 'banter', text: 'Watch out for that Stallion V8 weaving through Downtown — somebody owes Don Mateo money.', duration: 4.8 },
        SATIRICAL_ADS_1985[3],
      ],
    },
    'radio.fuego-107': {
      id: 'radio.fuego-107',
      name: 'Fuego 107 FM',
      type: 'radio',
      genre: 'latin-freestyle',
      dj: 'ELENA SOL',
      baseNote: 220.0, // A3
      bassNote: 110.0, // A2
      bpm: 124,
      volume: 0.14,
      loop: true,
      cues: [
        { speaker: 'FUEGO 107 FM · ELENA SOL', kind: 'banter', text: 'Caliente synth bass from Coral Marina to Gator Mist Bayou — keep dancing till dawn, mi gente!', duration: 4.8 },
        SATIRICAL_ADS_1985[3],
        { speaker: 'FUEGO 107 FM · ELENA SOL', kind: 'banter', text: 'Rumors say Sal Bellini is backing a new kid out of prison. Careful who you trust in 85!', duration: 4.9 },
        SATIRICAL_ADS_1985[2],
      ],
    },
    // Legacy station keys retained for save-file compatibility
    'radio.solara-fm': {
      id: 'radio.solara-fm',
      name: 'Wave 85 FM',
      type: 'radio',
      genre: 'synth-pop',
      dj: 'DJ ROXANNE',
      baseNote: 261.63,
      bassNote: 65.41,
      bpm: 118,
      volume: 0.14,
      loop: true,
      cues: [
        { speaker: 'WAVE 85 FM · DJ ROXANNE', kind: 'banter', text: 'Evening neon off Ocean Mirage — keep your headlights sharp on the strip.', duration: 4.5 },
        SATIRICAL_ADS_1985[0],
      ],
    },
    'radio.marina-waves': {
      id: 'radio.marina-waves',
      name: 'Fuego 107 FM',
      type: 'radio',
      genre: 'latin-freestyle',
      dj: 'ELENA SOL',
      baseNote: 220.0,
      bassNote: 110.0,
      bpm: 124,
      volume: 0.14,
      loop: true,
      cues: [
        { speaker: 'FUEGO 107 FM · ELENA SOL', kind: 'banter', text: 'Warm bay breeze from Coral Cays to Gator Mist Bayou.', duration: 4.4 },
        SATIRICAL_ADS_1985[3],
      ],
    },
    'radio.coastal-rock': {
      id: 'radio.coastal-rock',
      name: 'Sunset Shred 104',
      type: 'radio',
      genre: 'glam-metal',
      dj: 'BLAZE VANCE',
      baseNote: 146.83,
      bassNote: 73.42,
      bpm: 136,
      volume: 0.15,
      loop: true,
      cues: [
        { speaker: 'SUNSET SHRED 104 · BLAZE VANCE', kind: 'banter', text: 'Overdrive guitars all the way to Sunfield Airstrip — turn it up!', duration: 4.5 },
        SATIRICAL_ADS_1985[2],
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
    'ambience.bayou-swamp': {
      id: 'ambience.bayou-swamp',
      name: 'Gator Mist Bayou',
      type: 'ambience',
      position: [99, 0, 43],
      radius: 72,
      volume: 0.075,
      freq: 112,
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
    wet: { baseFreq: 112, clickFreq: 1240, decay: 0.095, noiseGain: 0.072, toneGain: 0.026 },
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
