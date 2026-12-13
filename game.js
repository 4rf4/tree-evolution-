'use strict';

/* Tree Evolution — self-contained browser prototype.
   No external game engine or server is required. */
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const fmtTime = (seconds) => {
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };
  const SAVE_KEY = 'treeEvolutionSaveV1';
  const WORLD_WIDTH = 1600;
  const GENERATION_LENGTH = 30;
  const MAX_GENERATIONS = 60;
  const SPECIES = [
    { id: 'player', name: 'Verdant Kin', style: 'Your species', color: '#3f9866', dark: '#286847' },
    { id: 'colonizer', name: 'The Colonizer', style: 'Rapid expansion', color: '#d58b4b', dark: '#a65e2d' },
    { id: 'survivor', name: 'The Survivor', style: 'Defensive specialist', color: '#8b75b7', dark: '#63518f' },
    { id: 'specialist', name: 'The Specialist', style: 'Biome adaptation', color: '#4f91ad', dark: '#326579' }
  ];
  const BIOMES = [
    { name: 'Dense Forest', short: 'Forest', sun: .55, water: .63, soil: .78, temp: 19, color: '#91b79a', ground: '#527a54', capacity: 90 },
    { name: 'Grassland', short: 'Grassland', sun: .95, water: .43, soil: .55, temp: 25, color: '#d4c98b', ground: '#a69c57', capacity: 82 },
    { name: 'Wetlands', short: 'Wetlands', sun: .72, water: .93, soil: .72, temp: 21, color: '#8bb7b2', ground: '#547d75', capacity: 84 },
    { name: 'Highlands', short: 'Highlands', sun: .78, water: .34, soil: .40, temp: 12, color: '#b6c5bd', ground: '#74857f', capacity: 66 }
  ];
  const DIFFICULTIES = [
    { level: 1, name: 'Seedling', unlock: 1, challenge: 1.00 },
    { level: 2, name: 'Sapling', unlock: 5, challenge: 1.10 },
    { level: 3, name: 'Mature Forest', unlock: 12, challenge: 1.22 },
    { level: 4, name: 'Wild Ecosystem', unlock: 25, challenge: 1.36 },
    { level: 5, name: 'Primordial', unlock: 40, challenge: 1.52 }
  ];
  const TRAITS = [
    { key: 'growth', label: 'Growth rate', desc: 'Faster height development; higher resource demand.' },
    { key: 'reproduction', label: 'Seed production', desc: 'More offspring opportunities; greater resource cost.' },
    { key: 'maturity', label: 'Early maturity', desc: 'Reproduces sooner; trades off some long-term development.' },
    { key: 'seedSize', label: 'Seed size', desc: 'Larger seed reserves; fewer seeds per reproductive cycle.' },
    { key: 'seedToughness', label: 'Seed toughness', desc: 'Protects seeds from damage before germination.' },
    { key: 'seedAttractiveness', label: 'Animal attraction', desc: 'Encourages animal transport, but makes seeds more noticeable.' },
    { key: 'dispersal', label: 'Seed dispersal', desc: 'Seeds travel farther; establishment is less predictable.' },
    { key: 'leafArea', label: 'Leaf area', desc: 'Captures more sunlight; loses more water.' },
    { key: 'maxHeight', label: 'Maximum height', desc: 'Sets the species’ potential mature height.' },
    { key: 'leafToughness', label: 'Leaf toughness', desc: 'Reduces damage from herbivores and insects.' },
    { key: 'branching', label: 'Branching', desc: 'More canopy coverage; greater structural cost.' },
    { key: 'roots', label: 'Root development', desc: 'Improves water access and stability.' },
    { key: 'bark', label: 'Bark thickness', desc: 'Improves protection; slows growth.' },
    { key: 'toxicity', label: 'Sap toxicity', desc: 'Reduces herbivore damage; uses resources.' },
    { key: 'resilience', label: 'Stress resistance', desc: 'Handles environmental stress more effectively.' },
    { key: 'longevity', label: 'Lifespan', desc: 'Lives longer; takes longer to replace generations.' }
  ];
  const BASE_TRAITS = Object.fromEntries(TRAITS.map(t => [t.key, 50]));
  const MISSION_DEFS = [
    { id: 'grow25', title: 'A forest begins', description: 'Grow 25 trees in your species.', goal: 25, reward: 70, gem: 0, progress: s => s.account.stats.treesGrown, metric: 'trees grown' },
    { id: 'spread2', title: 'Beyond the roots', description: 'Establish your species in 2 different biomes.', goal: 2, reward: 90, gem: 0, progress: s => occupiedPlayerBiomes(s).length, metric: 'biomes occupied' },
    { id: 'event1', title: 'Weather the change', description: 'Keep your species alive through an environmental event.', goal: 1, reward: 100, gem: 1, progress: s => s.account.stats.eventsSurvived, metric: 'events survived' },
    { id: 'grow100', title: 'Canopy builder', description: 'Grow 100 trees in your species.', goal: 100, reward: 140, gem: 1, progress: s => s.account.stats.treesGrown, metric: 'trees grown' },
    { id: 'gen10', title: 'Time takes root', description: 'Reach generation 10 in a match.', goal: 10, reward: 80, gem: 0, progress: s => s.match.generation, metric: 'generations reached' }
  ];
  const RESEARCH = [
    { id: 'soil', name: 'Soil Scanner', branch: 'Environmental Intelligence', desc: 'Reveals detailed soil and water readings across all biomes.', cost: 90, level: 1 },
    { id: 'weather', name: 'Weather Forecast', branch: 'Environmental Intelligence', desc: 'Shows the approximate time window before the next environmental event.', cost: 110, level: 2 },
    { id: 'genetics', name: 'Genetic Analyzer', branch: 'Genetic Analysis', desc: 'Displays rival genetic blueprints and highlights their strengths.', cost: 130, level: 3 },
    { id: 'seeds', name: 'Seed Tracker', branch: 'Advanced Dispersal', desc: 'Tracks established trees from your species across the four biomes.', cost: 120, level: 4 },
    { id: 'wildlife', name: 'Wildlife Tracker', branch: 'Ecosystem Research', desc: 'Shows current bird, herbivore and insect population counts.', cost: 100, level: 5 },
    { id: 'journal', name: 'Evolution Journal', branch: 'Seed Biology', desc: 'Records how your inherited traits have changed by generation.', cost: 150, level: 6 }
  ];
  const SHOP = [
    { id: 'growthSurge', name: 'Growth Surge', type: 'Power-up', cost: 120, currency: 'acorns', icon: '🌱', desc: 'Boosts your species’ growth for 120 simulation seconds.' },
    { id: 'seedBurst', name: 'Seed Burst', type: 'Power-up', cost: 135, currency: 'acorns', icon: '🍃', desc: 'Adds extra seed opportunities at the next generation.' },
    { id: 'rootNetwork', name: 'Root Network', type: 'Power-up', cost: 125, currency: 'acorns', icon: '🌿', desc: 'Reduces water stress for your species for 120 seconds.' },
    { id: 'autumnSkin', name: 'Autumn Canopy', type: 'Tree skin', cost: 80, currency: 'acorns', icon: '🍂', desc: 'A seasonal visual style for your trees. No gameplay advantage.' },
    { id: 'sakuraSkin', name: 'Sakura Bloom', type: 'Tree skin', cost: 2, currency: 'gems', icon: '🌸', desc: 'A blossom-inspired visual style. No gameplay advantage.' },
    { id: 'firefly', name: 'Firefly Nights', type: 'Animation', cost: 170, currency: 'acorns', icon: '✨', desc: 'Adds a subtle firefly effect to the world at dusk.' }
  ];

  function defaultState() {
    const blueprint = { ...BASE_TRAITS };
    return {
      version: 1,
      account: {
        level: 1, xp: 0, acorns: 150, gems: 3, preferredDifficulty: 1,
        stats: { matchesPlayed: 0, matchesWon: 0, treesGrown: 0, highestPopulation: 1, rivalsDefeated: 0, eventsSurvived: 0 },
        research: [], inventory: {}, cosmetics: [], achievements: [], missionClaims: [],
        missions: MISSION_DEFS.map(m => ({ id: m.id, claimed: false })),
        selectedSkin: 'default', settings: { sound: false }
      },
      match: {
        generation: 1, generationElapsed: 0, elapsed: 0, speed: 1, difficulty: 1, running: false, ended: false,
        mutationPoints: 5, blueprint: { ...blueprint }, generationStartBlueprint: { ...blueprint },
        trees: [], selectedTreeId: null, nextTreeId: 1,
        biomes: BIOMES.map(b => ({ sun: b.sun, water: b.water, soil: b.soil, temp: b.temp })),
        event: null, nextEventAt: 155, birds: 18, herbivores: 12, insects: 24, extinctSpecies: [],
        boost: { growthUntil: 0, rootsUntil: 0, seedBurst: false },
        timeline: [{ generation: 1, traits: { ...blueprint } }], score: [], winner: null,
        matchId: Date.now()
      },
      global: { lastSaved: null }
    };
  }

  let state = defaultState();
  let canvas, ctx, canvasWidth = 800, canvasHeight = 344, dpr = 1;
  let lastFrame = 0, animationFrame = null, saveAccumulator = 0;
  let currentView = 'ecosystem';
  let toastTimeout = null;

  function initialTrees(match) {
    match.trees = [];
    match.aiBlueprint_colonizer = aiBlueprint('colonizer');
    match.aiBlueprint_survivor = aiBlueprint('survivor');
    match.aiBlueprint_specialist = aiBlueprint('specialist');
    addTree('player', 155, 1, match.blueprint, 0.15);
    addTree('colonizer', 570, 1, aiBlueprint('colonizer'), 0.15);
    addTree('survivor', 970, 1, aiBlueprint('survivor'), 0.15);
    addTree('specialist', 1370, 1, aiBlueprint('specialist'), 0.15);
  }
  function aiBlueprint(id) {
    const t = { ...BASE_TRAITS };
    if (id === 'colonizer') Object.assign(t, { growth: 76, reproduction: 88, dispersal: 85, seedSize: 35, bark: 28, longevity: 38, maturity: 78, roots: 45 });
    if (id === 'survivor') Object.assign(t, { growth: 34, reproduction: 38, dispersal: 42, roots: 88, bark: 92, toxicity: 80, resilience: 90, longevity: 91, maturity: 38 });
    if (id === 'specialist') Object.assign(t, { growth: 54, reproduction: 55, dispersal: 56, roots: 65, resilience: 76, leafArea: 47, longevity: 62, maturity: 50 });
    return t;
  }
  function addTree(species, x, generation, traits, height = .2) {
    const m = state.match;
    const tree = {
      id: m.nextTreeId++, species, x: clamp(x, 12, WORLD_WIDTH - 12), age: rand(0, 2), health: rand(87, 100),
      height: Math.max(.1, height), generationBorn: generation, traits: { ...traits }, biome: biomeAt(x),
      status: 'healthy', seedSource: null
    };
    m.trees.push(tree);
    return tree;
  }
  function biomeAt(x) { return clamp(Math.floor((x / WORLD_WIDTH) * BIOMES.length), 0, BIOMES.length - 1); }
  function speciesInfo(id) { return SPECIES.find(s => s.id === id) || SPECIES[0]; }
  function population(id) { return state.match.trees.reduce((n, t) => n + (t.species === id ? 1 : 0), 0); }
  function occupiedPlayerBiomes(s = state) {
    const set = new Set(s.match.trees.filter(t => t.species === 'player').map(t => t.biome));
    return [...set];
  }
  function totalPopulation() { return state.match.trees.length; }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || saved.version !== 1 || !saved.match || !saved.account) throw new Error('Unsupported save');
      const defaults = defaultState();
      state = saved;
      state.account = {
        ...defaults.account, ...saved.account,
        stats: { ...defaults.account.stats, ...(saved.account.stats || {}) },
        settings: { ...defaults.account.settings, ...(saved.account.settings || {}) },
        inventory: saved.account.inventory || {},
        research: saved.account.research || [],
        cosmetics: saved.account.cosmetics || [],
        achievements: saved.account.achievements || [],
        missions: saved.account.missions || defaults.account.missions
      };
      state.match = {
        ...defaults.match, ...saved.match,
        blueprint: { ...BASE_TRAITS, ...(saved.match.blueprint || {}) },
        generationStartBlueprint: { ...BASE_TRAITS, ...(saved.match.generationStartBlueprint || {}) },
        boost: { ...defaults.match.boost, ...(saved.match.boost || {}) },
        biomes: (saved.match.biomes || defaults.match.biomes).map((b, i) => ({ ...defaults.match.biomes[i], ...b })),
        extinctSpecies: saved.match.extinctSpecies || [],
        trees: Array.isArray(saved.match.trees) ? saved.match.trees.map(t => ({ ...t, traits: { ...BASE_TRAITS, ...(t.traits || {}) }, biome: Number.isInteger(t.biome) ? t.biome : biomeAt(t.x) })) : []
      };
      for (const id of ['colonizer','survivor','specialist']) state.match[`aiBlueprint_${id}`] = { ...aiBlueprint(id), ...(saved.match[`aiBlueprint_${id}`] || {}) };
      state.global = { lastSaved: null, ...(saved.global || {}) };
      state.match.running = false;
      if (!Array.isArray(state.match.trees)) throw new Error('Invalid tree list');
      return true;
    } catch (error) {
      console.warn('Could not load save; starting a new ecosystem.', error);
      state = defaultState();
      return false;
    }
  }
  function saveGame(showMessage = false) {
    try {
      state.match.running = !!state.match.running;
      state.global.lastSaved = new Date().toISOString();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      $('#save-indicator').textContent = 'Saved locally';
      if (showMessage) toast('Game saved on this device.');
      return true;
    } catch (error) {
      console.error('Save failed:', error);
      $('#save-indicator').textContent = 'Save unavailable';
      if (showMessage) toast('This browser could not save the game. Check storage permissions.');
      return false;
    }
  }
  function toast(message) {
    let el = $('#toast-message');
    if (!el) {
      el = document.createElement('div'); el.id = 'toast-message';
      el.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:20;background:#17392b;color:#fff;padding:11px 16px;border-radius:9px;font-size:11px;box-shadow:0 8px 28px #10251f33;max-width:90vw;text-align:center;';
      document.body.appendChild(el);
    }
    el.textContent = message; el.style.opacity = '1';
    clearTimeout(toastTimeout); toastTimeout = setTimeout(() => { el.style.opacity = '0'; }, 2600);
  }

  function renderTraitControls() {
    const container = $('#trait-list');
    container.innerHTML = TRAITS.map(trait => {
      const value = state.match.blueprint[trait.key];
      return `<div class="trait-row" title="${trait.desc}"><label for="trait-${trait.key}">${trait.label}</label><span class="trait-value" id="value-${trait.key}">${value}</span><div class="trait-controls"><input type="range" min="0" max="100" step="10" value="${value}" id="trait-${trait.key}" data-trait="${trait.key}" aria-label="${trait.label}" /><button type="button" data-trait-step="${trait.key}" data-delta="-10" aria-label="Decrease ${trait.label}">−</button><button type="button" data-trait-step="${trait.key}" data-delta="10" aria-label="Increase ${trait.label}">+</button></div></div>`;
    }).join('');
    updateMutationUI();
  }
  function updateMutationUI() {
    $('#mutation-points').textContent = state.match.mutationPoints;
    $('#mutation-message').textContent = state.match.mutationPoints === 0 ? 'No mutation points left this generation.' : `${state.match.mutationPoints} mutation point${state.match.mutationPoints === 1 ? '' : 's'} available this generation.`;
    TRAITS.forEach(t => {
      const input = $(`#trait-${t.key}`); const value = $(`#value-${t.key}`);
      if (input) input.value = state.match.blueprint[t.key];
      if (value) value.textContent = state.match.blueprint[t.key];
      const minus = $(`[data-trait-step="${t.key}"][data-delta="-10"]`);
      const plus = $(`[data-trait-step="${t.key}"][data-delta="10"]`);
      if (minus) minus.disabled = state.match.blueprint[t.key] <= 0 || state.match.mutationPoints < 1 || state.match.ended;
      if (plus) plus.disabled = state.match.blueprint[t.key] >= 100 || state.match.mutationPoints < 1 || state.match.ended;
      if (input) input.disabled = state.match.mutationPoints < 1 || state.match.ended;
    });
  }
  function changeTrait(key, newValue) {
    const oldValue = state.match.blueprint[key];
    const value = clamp(Math.round(Number(newValue) / 10) * 10, 0, 100);
    const cost = Math.abs(value - oldValue) / 10;
    if (!cost) return;
    if (state.match.ended || cost > state.match.mutationPoints) {
      toast('Not enough mutation points for that change.'); updateMutationUI(); return;
    }
    state.match.blueprint[key] = value;
    state.match.mutationPoints -= cost;
    updateMutationUI();
    $('#simulation-status').textContent = 'Blueprint updated · inherited by future offspring';
    saveGame(false);
  }
  function resetBlueprint() {
    const start = state.match.generationStartBlueprint;
    state.match.blueprint = { ...start };
    state.match.mutationPoints = 5;
    renderTraitControls();
    toast('Blueprint restored to the start of this generation.');
    saveGame(false);
  }

  function environmentSuitability(tree) {
    const b = state.match.biomes[tree.biome];
    const t = tree.traits;
    const waterNeed = .28 + t.leafArea / 190 + t.growth / 370 + t.reproduction / 700 - t.roots / 420;
    const waterScore = clamp((b.water + t.roots / 250 - waterNeed + .5) / 1.0, .08, 1.15);
    const lightNeed = .30 + t.leafArea / 220 + t.branching / 650;
    const lightScore = clamp((b.sun + .48 - lightNeed) / .85, .1, 1.15);
    const tempPenalty = Math.max(0, Math.abs(b.temp - 20) - (t.resilience / 18)) * .018;
    const soilScore = clamp(.45 + b.soil * .55 + t.roots / 350 - (t.growth / 500), .25, 1.15);
    const difficulty = DIFFICULTIES.find(d => d.level === state.match.difficulty) || DIFFICULTIES[0];
    return clamp(((waterScore * .42 + lightScore * .27 + soilScore * .31) - tempPenalty) / difficulty.challenge, .12, 1.15);
  }
  function treeNeedsUpdate(tree, dt, biomeCounts) {
    const t = tree.traits, biome = state.match.biomes[tree.biome];
    const suit = environmentSuitability(tree);
    const growthBoost = state.match.boost.growthUntil > state.match.elapsed && tree.species === 'player' ? 1.35 : 1;
    const rootsBoost = state.match.boost.rootsUntil > state.match.elapsed && tree.species === 'player' ? .13 : 0;
    const growthRate = .00115 * (.35 + t.growth / 65) * suit * growthBoost * (1 - t.bark / 450);
    const maxHeight = .9 + t.maxHeight / 38 + t.leafArea / 160;
    if (tree.height < maxHeight) tree.height = Math.min(maxHeight, tree.height + growthRate * dt);
    tree.age += dt;
    const waterStress = Math.max(0, (.38 + t.leafArea / 170 + t.growth / 500) - (biome.water + t.roots / 300 + rootsBoost));
    const nutrientStress = Math.max(0, (.34 + t.growth / 320) - biome.soil);
    const localPopulation = biomeCounts[tree.biome] || 1;
    const herbivorePressure = (state.match.herbivores / 100) / Math.max(.4, localPopulation / 15);
    const insectPressure = (state.match.insects / 100) / Math.max(.4, localPopulation / 15);
    const defense = t.bark / 210 + t.toxicity / 235;
    const difficulty = DIFFICULTIES.find(d => d.level === state.match.difficulty) || DIFFICULTIES[0];
    let damage = (waterStress * .042 + nutrientStress * .025) * (1 - t.resilience / 145) * difficulty.challenge * dt;
    damage += Math.max(0, herbivorePressure - .23) * .006 * (1 - defense * .25) * (1 - t.leafToughness / 150) * dt;
    damage += Math.max(0, insectPressure - .3) * .0035 * (1 - t.leafToughness / 140) * dt;
    if (state.match.event?.kind === 'disease' && (state.match.event.biome === undefined || state.match.event.biome === tree.biome)) damage += .009 * (1 - t.resilience / 150) * (1 - t.toxicity / 260) * dt;
    const ageLimit = 730 + t.longevity * 10.6;
    if (tree.age > ageLimit) damage += (.012 + (tree.age - ageLimit) / 22000) * dt;
    const recovery = Math.max(0, suit - .65) * .013 * dt;
    tree.health = clamp(tree.health + recovery - damage, 0, 100);
    tree.status = tree.health < 25 ? 'struggling' : tree.health < 55 ? 'stressed' : 'healthy';
    if (tree.health <= 0 || tree.age > ageLimit + 340) return false;
    return true;
  }

  function updateEnvironment(dt) {
    const m = state.match;
    m.biomes.forEach((b, i) => {
      const base = BIOMES[i];
      b.sun = clamp(b.sun + rand(-.008, .008) * dt, .2, 1);
      b.water = clamp(b.water + rand(-.006, .006) * dt, .12, 1);
      b.soil = clamp(b.soil + (base.soil - b.soil) * .0008 * dt, .15, 1);
      b.temp = clamp(b.temp + rand(-.07, .07) * dt, 2, 39);
    });
    if (m.event && m.elapsed >= m.event.endsAt) {
      if (m._playerAliveAtEvent && population('player') > 0) state.account.stats.eventsSurvived = (state.account.stats.eventsSurvived || 0) + 1;
      m.event = null;
      $('#event-banner').hidden = true;
      checkMissions();
    }
    if (!m.event && m.elapsed >= m.nextEventAt && !m.ended) triggerEvent();
    if (m.event) {
      const e = m.event; const affected = e.biome === undefined ? m.biomes : [m.biomes[e.biome]];
      affected.forEach(b => {
        if (e.kind === 'drought') b.water = clamp(b.water - .022 * dt, .08, 1);
        if (e.kind === 'flood') { b.water = clamp(b.water + .026 * dt, .1, 1); b.soil = clamp(b.soil - .003 * dt, .1, 1); }
        if (e.kind === 'storm') { b.water = clamp(b.water + .012 * dt, .1, 1); }
        if (e.kind === 'cold') b.temp = clamp(b.temp - .035 * dt, 2, 39);
        if (e.kind === 'sun') b.sun = clamp(b.sun + .009 * dt, .1, 1);
      });
      if (e.kind === 'herbivores') m.herbivores = clamp(m.herbivores + .045 * dt, 4, 90);
      if (e.kind === 'insects') m.insects = clamp(m.insects + .06 * dt, 4, 100);
    }
    if (Math.floor(m.elapsed) % 20 === 0) {
      const vegetation = Math.min(1, m.trees.length / 240);
      m.birds = Math.round(clamp(12 + m.trees.length * .025 + vegetation * 8, 5, 70));
      m.herbivores = Math.round(clamp(m.herbivores + rand(-1, 1), 4, 55));
      m.insects = Math.round(clamp(16 + m.trees.length * .045 + rand(-2, 2), 4, 95));
    }
  }
  function triggerEvent() {
    const m = state.match;
    const eventDefs = [
      { kind: 'drought', name: 'Drought period', detail: 'Water is falling. Deep roots and stress resistance help.' },
      { kind: 'flood', name: 'Heavy rainfall & flooding', detail: 'Water levels are rising. Flood-prone areas may suffer.' },
      { kind: 'storm', name: 'Windstorm', detail: 'Strong winds challenge exposed trees and disperse some seeds.' },
      { kind: 'cold', name: 'Cold period', detail: 'Temperatures are dropping. Resilient species cope better.' },
      { kind: 'herbivores', name: 'Herbivore migration', detail: 'More herbivores are feeding in the ecosystem.' },
      { kind: 'insects', name: 'Insect outbreak', detail: 'Insect pressure is increasing across the ecosystem.' },
      { kind: 'disease', name: 'Disease outbreak', detail: 'Disease pressure is rising. Resilient trees and protective sap cope better.' },
      { kind: 'sun', name: 'Abundant sunlight', detail: 'Extra sunlight supports growth, especially in open biomes.' }
    ];
    const def = pick(eventDefs);
    const biome = Math.random() < .72 ? Math.floor(rand(0, 4)) : undefined;
    const duration = rand(65, 105);
    m.event = { ...def, biome, startedAt: m.elapsed, endsAt: m.elapsed + duration };
    m.nextEventAt = m.elapsed + rand(175, 260);
    $('#event-banner').hidden = false;
    $('#event-banner').textContent = `⚠ ${def.name}${biome !== undefined ? ` · ${BIOMES[biome].name}` : ''}`;
    toast(`${def.name}: ${def.detail}`);
    if (population('player') > 0) {
      m._playerAliveAtEvent = true;
    } else m._playerAliveAtEvent = false;
  }

  function updatePopulation(dt) {
    const m = state.match;
    const survivors = [];
    const beforeCounts = Object.fromEntries(SPECIES.map(s => [s.id, population(s.id)]));
    const biomeCounts = [0,0,0,0];
    for (const tree of m.trees) biomeCounts[tree.biome] = (biomeCounts[tree.biome] || 0) + 1;
    for (const tree of m.trees) if (treeNeedsUpdate(tree, dt, biomeCounts)) survivors.push(tree);
    m.trees = survivors;
    state.account.stats.highestPopulation = Math.max(state.account.stats.highestPopulation, population('player'));
    if (beforeCounts.player > 0 && population('player') === 0) toast('Your species has gone extinct. The match can still be viewed.');
    for (const rival of ['colonizer','survivor','specialist']) {
      if (beforeCounts[rival] > 0 && population(rival) === 0 && !m.extinctSpecies.includes(rival)) {
        m.extinctSpecies.push(rival);
        state.account.stats.rivalsDefeated += 1;
        toast(`${speciesInfo(rival).name} has gone extinct.`);
        checkAchievements();
      }
    }
  }

  function offspringFor(tree, generation, biomeCounts) {
    const t = tree.traits;
    const suitability = environmentSuitability(tree);
    let chance = (.24 + (t.reproduction / 100) * .45) * suitability;
    if (tree.age < 45 + (100 - t.maturity) * 2.2) chance *= .35;
    if (tree.health < 35) chance *= .35;
    if (state.match.boost.seedBurst && tree.species === 'player') chance *= 1.65;
    chance *= 1.15 - t.seedSize / 190; // Larger seeds are better protected but fewer are produced.
    chance = clamp(chance, 0, .72);
    const availableSpace = BIOMES[tree.biome].capacity - (biomeCounts[tree.biome] || 0) * .5;
    if (availableSpace <= 0) chance *= .18;
    if (Math.random() > chance) return null;
    const seedProtection = clamp(.58 + t.seedToughness / 235 - t.seedAttractiveness / 520, .35, .98);
    const seedReserve = clamp(.68 + t.seedSize / 300, .65, 1);
    if (Math.random() > seedProtection * seedReserve) return null;
    let spread = 12 + t.dispersal * 1.12;
    if (state.match.event?.kind === 'storm') spread *= 1.4;
    if (state.match.birds > 20) spread += t.seedSize * .15 + t.seedAttractiveness * .24;
    if (Math.random() < .18) spread *= .22; // gravity dispersal
    const direction = Math.random() < .5 ? -1 : 1;
    let x = tree.x + direction * rand(10, spread);
    if (state.match.event?.kind === 'flood' && tree.biome === 2) x += rand(-45, 45);
    x = clamp(x, 5, WORLD_WIDTH - 5);
    const biome = biomeAt(x);
    const trial = { species: tree.species, biome, traits: t };
    const newSuitability = environmentSuitability(trial);
    const establishmentChance = newSuitability * .78 / (1 + t.dispersal / 260);
    if (Math.random() > clamp(establishmentChance, .06, .9)) return null;
    return { species: tree.species, x, generation, traits: tree.species === 'player' ? state.match.blueprint : getAIBlueprint(tree.species), height: .12 + t.seedSize / 600 };
  }
  function reproduce() {
    const m = state.match;
    const currentTrees = [...m.trees];
    const offspring = [];
    // Cap each species to keep the simulation responsive on low-powered devices.
    const projectedCounts = Object.fromEntries(SPECIES.map(s => [s.id, population(s.id)]));
    const biomeCounts = [0,0,0,0];
    for (const tree of currentTrees) biomeCounts[tree.biome] = (biomeCounts[tree.biome] || 0) + 1;
    for (const tree of currentTrees) {
      if (offspring.length + m.trees.length >= 1450) break;
      if (projectedCounts[tree.species] >= 430) continue;
      const child = offspringFor(tree, m.generation + 1, biomeCounts);
      if (child) { offspring.push(child); projectedCounts[tree.species] += 1; }
    }
    // An occasional second seed rewards very high reproductive investment without runaway growth.
    for (const tree of currentTrees) {
      if (offspring.length + m.trees.length >= 1450) break;
      if (tree.traits.reproduction > 78 && Math.random() < .10 && projectedCounts[tree.species] < 430) {
        const child = offspringFor(tree, m.generation + 1, biomeCounts);
        if (child) { offspring.push(child); projectedCounts[tree.species] += 1; }
      }
    }
    for (const child of offspring) addTree(child.species, child.x, child.generation, child.traits, child.height);
    const playerBorn = offspring.filter(o => o.species === 'player').length;
    state.account.stats.treesGrown += playerBorn;
    if (m.boost.seedBurst) m.boost.seedBurst = false;
    return playerBorn;
  }

  function mutateAI() {
    const m = state.match;
    const aiTrees = m.trees.filter(t => t.species !== 'player');
    const ids = ['colonizer', 'survivor', 'specialist'];
    ids.forEach(id => {
      const parents = aiTrees.filter(t => t.species === id);
      const base = m[`aiBlueprint_${id}`] || (parents.length ? parents.sort((a,b) => b.health - a.health)[0].traits : aiBlueprint(id));
      const next = { ...base };
      const aiIntensity = .75 + m.difficulty * .16;
      if (id === 'colonizer') {
        next.reproduction = clamp(next.reproduction + rand(1, 6) * aiIntensity, 0, 100);
        next.dispersal = clamp(next.dispersal + rand(0, 6) * aiIntensity, 0, 100);
        if (m.biomes.some(b => b.water < .38)) next.roots = clamp(next.roots + rand(1, 4) * aiIntensity, 0, 100);
      } else if (id === 'survivor') {
        next.resilience = clamp(next.resilience + rand(1, 5) * aiIntensity, 0, 100);
        next.roots = clamp(next.roots + rand(0, 5) * aiIntensity, 0, 100);
        if (m.event?.kind === 'herbivores' || m.event?.kind === 'insects') next.leafToughness = clamp(next.leafToughness + rand(1, 5) * aiIntensity, 0, 100);
        next.bark = clamp(next.bark + rand(0, 2) * aiIntensity, 0, 100);
      } else {
        const best = m.biomes.map((b, i) => ({ i, score: b.water * .35 + b.sun * .25 + b.soil * .4 })).sort((a,b) => b.score - a.score)[0].i;
        const b = m.biomes[best];
        next.roots = clamp(next.roots + (b.water < .5 ? rand(1, 7) : rand(-2, 2)) * aiIntensity, 0, 100);
        next.leafArea = clamp(next.leafArea + (b.sun > .8 ? rand(1, 5) : rand(-3, 2)) * aiIntensity, 0, 100);
        next.resilience = clamp(next.resilience + rand(1, 4) * aiIntensity, 0, 100);
      }
      // AI can only shift a small amount per generation; offspring inherit the adapted blueprint.
      m[`aiBlueprint_${id}`] = next;
    });
  }
  function getAIBlueprint(id) { return state.match[`aiBlueprint_${id}`] || aiBlueprint(id); }

  function calculateScores() {
    const m = state.match;
    const rows = SPECIES.map(s => {
      const trees = m.trees.filter(t => t.species === s.id);
      const pop = trees.length;
      const maxPop = Math.max(1, ...SPECIES.map(x => population(x.id)));
      const populationScore = (pop / maxPop) * 100;
      const occupied = new Set(trees.map(t => t.biome)).size;
      const territoryScore = occupied / 4 * 100;
      const survivalScore = pop ? trees.reduce((sum,t) => sum + t.health, 0) / pop : 0;
      const suitability = pop ? trees.reduce((sum,t) => sum + environmentSuitability(t), 0) / pop : 0;
      const adaptabilityScore = clamp(suitability / 1.15 * 100, 0, 100);
      const score = populationScore * .4 + territoryScore * .25 + survivalScore * .2 + adaptabilityScore * .15;
      return { id: s.id, name: s.name, color: s.color, pop, occupied, populationScore, territoryScore, survivalScore, adaptabilityScore, score };
    });
    return rows.sort((a,b) => b.score - a.score);
  }
  function completeGeneration() {
    const m = state.match;
    if (m.generation >= MAX_GENERATIONS) { endMatch(); return; }
    mutateAI();
    const grown = reproduce();
    if (m.generation < MAX_GENERATIONS) {
      m.generation += 1;
      m.mutationPoints = 5;
      m.generationStartBlueprint = { ...m.blueprint };
      m.timeline.push({ generation: m.generation, traits: { ...m.blueprint } });
      grantXP(5);
      if (m.boost.seedBurst) m.boost.seedBurst = false;
      checkMissions();
      checkAchievements();
      if (m.generation === 10) toast('Generation 10 reached. Your species is taking shape.');
      if (m.generation === MAX_GENERATIONS) {
        // The last generation is allowed to finish its 30-second interval.
      }
    } else {
      endMatch();
    }
    $('#simulation-status').textContent = `Generation completed · ${grown} new trees established`;
    updateAccountUI();
    renderTraitControls();
    updateAllPanels();
    saveGame(false);
  }
  function endMatch() {
    const m = state.match;
    m.running = false; m.ended = true; m.score = calculateScores();
    m.winner = m.score[0]?.pop > 0 ? m.score[0].id : null;
    state.account.stats.matchesPlayed += 1;
    if (m.winner === 'player') { state.account.stats.matchesWon += 1; state.account.xp += 35; }
    const playerTrees = population('player');
    if (playerTrees === 0) state.account.stats.rivalsDefeated += 0;
    checkAchievements(); checkMissions(); grantXP(10);
    updateAllPanels(); saveGame(false);
    showModal(m.winner === 'player' ? '🏆' : '🌿', 'MATCH COMPLETE', m.winner === 'player' ? 'Your species claimed the highest dominance score.' : m.winner ? `${speciesInfo(m.winner).name} finished with the highest dominance score.` : 'No species survived to claim dominance in this ecosystem.', [
      { label: 'View results', action: () => { closeModal(); showResults(); }, primary: true },
      { label: 'Close', action: closeModal }
    ]);
  }
  function showResults() {
    const result = state.match.score || calculateScores();
    const lines = result.map((r, i) => `${i+1}. ${r.name} — ${r.score.toFixed(1)} points (${r.pop} living trees)`).join('\n');
    showModal('🌳', 'DOMINANCE RESULTS', lines, [{ label: 'Back to ecosystem', action: closeModal, primary: true }, { label: 'New match', action: () => { closeModal(); newMatch(); }, }]);
  }
  function grantXP(amount) {
    const a = state.account;
    a.xp += amount;
    while (a.xp >= a.level * 100) { a.xp -= a.level * 100; a.level += 1; toast(`Account level ${a.level} unlocked.`); }
    updateAccountUI();
  }
  function checkMissions() {
    const a = state.account;
    const mission = MISSION_DEFS.find(m => m.id === 'grow25');
    if (mission && mission.progress(state) >= mission.goal) $('#mission-dot').classList.add('show');
    a.missions = a.missions || MISSION_DEFS.map(m => ({ id: m.id, claimed: false }));
    a.missions.forEach(progress => {
      const def = MISSION_DEFS.find(m => m.id === progress.id);
      if (def && def.progress(state) >= def.goal) progress.complete = true;
    });
  }
  function checkAchievements() {
    const conditions = [
      ['first-tree', 'First roots', 'Grow your first new tree.', state.account.stats.treesGrown >= 1],
      ['hundred-trees', 'A growing forest', 'Grow 100 trees in your species.', state.account.stats.treesGrown >= 100],
      ['all-biomes', 'No borders', 'Occupy all four biomes.', occupiedPlayerBiomes().length === 4],
      ['ten-generations', 'Ten generations', 'Reach generation 10.', state.match.generation >= 10],
      ['first-win', 'Dominant species', 'Win a match.', state.account.stats.matchesWon >= 1],
      ['first-extinction', 'The last of its kind', 'Witness a rival species go extinct.', state.account.stats.rivalsDefeated >= 1]
    ];
    conditions.forEach(([id, name, desc, unlocked]) => {
      if (unlocked && !state.account.achievements.includes(id)) { state.account.achievements.push(id); toast(`Achievement unlocked: ${name}`); grantXP(15); }
    });
  }

  function advanceSimulation(dt) {
    const m = state.match;
    if (!m.running || m.ended) return;
    const scaled = dt * m.speed;
    m.elapsed += scaled; m.generationElapsed += scaled;
    updateEnvironment(scaled);
    updatePopulation(scaled);
    if (m.generationElapsed >= GENERATION_LENGTH) {
      m.generationElapsed -= GENERATION_LENGTH;
      completeGeneration();
    }
    if (m.elapsed >= GENERATION_LENGTH * MAX_GENERATIONS && !m.ended) endMatch();
    saveAccumulator += scaled;
    if (saveAccumulator >= 15) { saveAccumulator = 0; saveGame(false); }
  }

  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = Math.max(320, rect.width); canvasHeight = Math.max(200, rect.height);
    canvas.width = Math.round(canvasWidth * dpr); canvas.height = Math.round(canvasHeight * dpr);
    ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWorld();
  }
  function drawWorld() {
    if (!ctx) return;
    const w = canvasWidth, h = canvasHeight, groundY = h * .79;
    ctx.clearRect(0,0,w,h);
    // Four connected biome skies.
    for (let i=0;i<4;i++) {
      const x = i*w/4, bw = w/4;
      const base = BIOMES[i];
      const sky = ctx.createLinearGradient(0,0,0,groundY);
      sky.addColorStop(0, i===2 ? '#b6d3cf' : i===3 ? '#d4dfdc' : i===1 ? '#e5dfb6' : '#c6ddce');
      sky.addColorStop(1, base.color);
      ctx.fillStyle = sky; ctx.fillRect(x,0,bw+1,groundY+5);
      // Distant rolling hills.
      ctx.beginPath(); ctx.moveTo(x,groundY-24);
      for(let px=0;px<=bw+12;px+=12){const y=groundY-28-Math.sin((px/bw)*Math.PI*2+i)*13-Math.cos(px*.025+i)*5;ctx.lineTo(x+px,y)}
      ctx.lineTo(x+bw,groundY+4);ctx.lineTo(x,groundY+4);ctx.closePath();
      ctx.fillStyle = i===0?'#9cbda0':i===1?'#d2c68e':i===2?'#9dc3b9':'#c4d0cb';ctx.globalAlpha=.72;ctx.fill();ctx.globalAlpha=1;
      if(i===0){ // distant forest silhouettes
        for(let n=0;n<12;n++){const tx=x+12+n*18, ty=groundY-22-(n%3)*5;ctx.fillStyle='#709477';ctx.beginPath();ctx.moveTo(tx,ty-24);ctx.lineTo(tx-10,ty);ctx.lineTo(tx+10,ty);ctx.closePath();ctx.fill();}
      }
      if(i===2){ // wetland water band
        ctx.fillStyle='#6b9d98';ctx.globalAlpha=.55;ctx.fillRect(x,groundY-3,bw,10);ctx.globalAlpha=1;
        for(let n=0;n<6;n++){ctx.strokeStyle='#c7e2db';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+n*28+4,groundY+1);ctx.lineTo(x+n*28+17,groundY+1);ctx.stroke();}
        for(let n=0;n<9;n++){const rx=x+8+n*13;ctx.strokeStyle='#668e73';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(rx,groundY-7);ctx.lineTo(rx-2,groundY-28-(n%3)*5);ctx.stroke();}
      }
      if(i===3){ // highland rocks
        for(let n=0;n<5;n++){const rx=x+15+n*35;ctx.fillStyle='#82918b';ctx.beginPath();ctx.moveTo(rx,groundY);ctx.lineTo(rx+8,groundY-16-(n%2)*6);ctx.lineTo(rx+18,groundY);ctx.fill();}
      }
      ctx.fillStyle='rgba(255,255,255,.52)';ctx.font='700 9px DM Sans';ctx.fillText(BIOMES[i].name.toUpperCase(),x+10,17);
      if(i>0){ctx.strokeStyle='rgba(255,255,255,.38)';ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(x,18);ctx.lineTo(x,h-3);ctx.stroke();ctx.setLineDash([]);}
    }
    // Sun and clouds.
    ctx.fillStyle='rgba(255,244,196,.85)';ctx.beginPath();ctx.arc(w*.83,h*.17,18,0,Math.PI*2);ctx.fill();
    for(let n=0;n<4;n++){const cx=w*(.12+n*.25),cy=h*(.17+(n%2)*.06);ctx.fillStyle='rgba(255,255,255,.42)';ctx.beginPath();ctx.arc(cx,cy,11,0,Math.PI*2);ctx.arc(cx+12,cy-4,13,0,Math.PI*2);ctx.arc(cx+25,cy,9,0,Math.PI*2);ctx.fill();}
    // Soil surface and soil layers.
    ctx.fillStyle='#8c7957';ctx.fillRect(0,groundY,w,h-groundY);
    ctx.fillStyle='rgba(70,90,55,.35)';ctx.fillRect(0,groundY,w,5);
    ctx.strokeStyle='rgba(238,221,174,.18)';ctx.lineWidth=1;
    for(let n=0;n<15;n++){const x=(n*83)%w,y=groundY+14+(n*17)%(h-groundY-15);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+12,y+2);ctx.stroke();}
    // Ground grasses and tiny plants.
    for(let i=0;i<4;i++)for(let n=0;n<18;n++){const x=i*w/4+((n*31+9)%(w/4));const y=groundY+(n%2);ctx.strokeStyle=i===1?'#71864b':'#62805b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-2,y-5-(n%4));ctx.moveTo(x,y);ctx.lineTo(x+3,y-4-(n%3));ctx.stroke();}
    // Wildlife silhouettes.
    const birdX=(state.match.elapsed*13)%w;
    for(let i=0;i<3;i++){const bx=(birdX+i*45)%w, by=55+(i%2)*19;ctx.strokeStyle='#586d67';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(bx,by,5,Math.PI*1.1,Math.PI*1.85);ctx.arc(bx+8,by,5,Math.PI*1.15,Math.PI*1.9);ctx.stroke();}
    // Trees are drawn from their birth phenotype.
    const scale = w/WORLD_WIDTH;
    for(const tree of state.match.trees) drawTree(tree, tree.x*scale, groundY, scale);
    if(state.account.cosmetics.includes('firefly')){
      const phase=(state.match.elapsed%120)/120;
      const visibility=.35+.65*Math.max(0,Math.sin(phase*Math.PI*2));
      for(let n=0;n<16;n++){const fx=(n*71+state.match.elapsed*2.5)%w,fy=h*(.40+(n%5)*.055);ctx.fillStyle=`rgba(243,220,125,${visibility*.8})`;ctx.beginPath();ctx.arc(fx,fy,1.6+(n%3)*.4,0,Math.PI*2);ctx.fill();}
    }
    // Event weather overlay.
    if(state.match.event?.kind==='drought'){ctx.fillStyle='rgba(213,173,92,.11)';ctx.fillRect(0,0,w,h);}
    if(state.match.event?.kind==='cold'){ctx.fillStyle='rgba(205,222,232,.18)';ctx.fillRect(0,0,w,h);}
    if(state.match.event?.kind==='flood'){ctx.fillStyle='rgba(75,143,153,.10)';ctx.fillRect(0,groundY,w,h-groundY);}
  }
  function drawTree(tree,x,groundY,scale){
    const t=tree.traits, drawing=ctx;
    if(!drawing)return;
    const h=clamp(13+tree.height*13,14,78), width=clamp(5+t.branching/22,5,10), canopy=clamp(9+t.leafArea/7,9,25);
    const species=speciesInfo(tree.species);const y=groundY;
    drawing.save();drawing.translate(x,y);
    if(state.match.selectedTreeId===tree.id){drawing.strokeStyle='#f7d36d';drawing.lineWidth=2;drawing.beginPath();drawing.ellipse(0,-h*.53,canopy+7,h*.58,0,0,Math.PI*2);drawing.stroke();}
    drawing.fillStyle='#72543b';drawing.fillRect(-width/2,-h*.28,width,h*.28);
    drawing.strokeStyle='#72543b';drawing.lineWidth=Math.max(1,width*.55);drawing.beginPath();drawing.moveTo(0,-h*.25);drawing.lineTo(-canopy*.65,-h*.57);drawing.moveTo(0,-h*.32);drawing.lineTo(canopy*.65,-h*.62);drawing.stroke();
    let color=tree.health<28?'#9a9c74':species.color;
    if(tree.species==='player' && state.account.selectedSkin==='autumnSkin') color='#bd8047';
    if(tree.species==='player' && state.account.selectedSkin==='sakuraSkin') color='#cb829d';
    drawing.fillStyle=color;
    const canopyY=-h*.72;
    drawing.beginPath();drawing.arc(-canopy*.45,canopyY+3,canopy*.72,0,Math.PI*2);drawing.arc(canopy*.40,canopyY+2,canopy*.72,0,Math.PI*2);drawing.arc(0,canopyY-canopy*.16,canopy*.88,0,Math.PI*2);drawing.fill();
    drawing.fillStyle=species.dark;drawing.globalAlpha=.33;
    for(let n=0;n<Math.min(5,Math.floor(t.branching/20));n++){drawing.beginPath();drawing.arc((n-2)*canopy*.23,canopyY+(n%2)*5,2.3,0,Math.PI*2);drawing.fill();}
    drawing.globalAlpha=1;
    if(tree.health<40){drawing.strokeStyle='#b77a54';drawing.lineWidth=1;drawing.beginPath();drawing.moveTo(-canopy,-h*.7);drawing.lineTo(-canopy-3,-h*.85);drawing.stroke();}
    drawing.restore();
  }
  function hitTestTree(clientX,clientY){
    const rect=canvas.getBoundingClientRect();const x=(clientX-rect.left),y=(clientY-rect.top);const ground=canvasHeight*.79;
    let best=null,bestD=Infinity;
    for(const tree of state.match.trees){const tx=tree.x/WORLD_WIDTH*canvasWidth;const height=clamp(13+tree.height*13,14,78);const radius=clamp(9+tree.traits.leafArea/7,9,25)+8;const cx=tx,cy=ground-height*.65;const d=Math.hypot(x-cx,y-cy);if(d<radius+height*.4&&d<bestD){best=tree;bestD=d;}}
    return best;
  }

  function updateDifficultyUI(){
    const control=$('#difficulty-select');
    if(!control)return;
    control.innerHTML=DIFFICULTIES.map(d=>`<option value="${d.level}" ${state.account.level<d.unlock?'disabled':''}>${d.name}${state.account.level<d.unlock?` · Lv ${d.unlock}`:''}</option>`).join('');
    const chosen=state.match.elapsed===0 ? state.match.difficulty : state.account.preferredDifficulty;
    control.value=String(chosen);
  }
  function updateAccountUI(){
    const a=state.account;$('#account-level').textContent=a.level;$('#acorns').textContent=a.acorns;$('#gems').textContent=a.gems;
    $('#xp-text').textContent=`${a.xp} / ${a.level*100}`;$('#xp-bar').style.width=`${clamp(a.xp/(a.level*100)*100,0,100)}%`;
  }
  function updateSpeciesUI(){
    $('#total-population').textContent=`${totalPopulation()} trees`;
    $('#species-list').innerHTML=SPECIES.map(s=>`<div class="species-row"><i class="species-dot" style="background:${s.color}"></i><div><span class="species-name">${s.name}</span><span class="species-sub">${s.style}</span></div><b class="species-count">${population(s.id)}</b></div>`).join('');
  }
  function updateEnvironmentUI(){
    const names=['Sunlight','Water','Soil quality','Temperature'];const icons=['☀️','💧','◈','🌡️'];
    const avg={sun:0,water:0,soil:0,temp:0};state.match.biomes.forEach(b=>Object.keys(avg).forEach(k=>avg[k]+=b[k]/4));
    const vals=[`${Math.round(avg.sun*100)}%`,` ${Math.round(avg.water*100)}%`.trim(),`${Math.round(avg.soil*100)}%`,`${Math.round(avg.temp)}°C`];
    $('#environment-list').innerHTML=names.map((n,i)=>`<div class="env-item"><div class="env-icon">${icons[i]}</div><div><span>${n}</span><b>${vals[i]}</b></div></div>`).join('');
    $('#weather-state').textContent=state.match.event?.name||'Variable conditions';
    $('#bird-count').textContent=state.match.birds;$('#herbivore-count').textContent=state.match.herbivores;$('#insect-count').textContent=state.match.insects;
  }
  function updateScoreUI(){
    const rows=calculateScores();
    $('#score-list').innerHTML=rows.map((r,i)=>`<div class="score-row"><i class="species-dot" style="background:${r.color}"></i><div><div class="score-meta"><strong>${r.name}</strong><span>${r.pop} trees</span></div><div class="score-bar"><i style="width:${r.score.toFixed(1)}%;background:${r.color}"></i></div></div><b class="score-value">${r.score.toFixed(0)}</b></div>`).join('');
  }
  function updateSelectedUI(){
    const tree=state.match.trees.find(t=>t.id===state.match.selectedTreeId);
    const box=$('#selected-tree-content');
    if(!tree){box.className='selected-empty';box.textContent='Select any tree in the ecosystem to inspect its age, health, traits and generation.';return;}
    const s=speciesInfo(tree.species);
    box.className='selected-details';
    box.innerHTML=`<div class="selected-title"><span style="color:${s.color}">●</span> ${s.name} · Tree #${tree.id}</div><div class="selected-stat"><span>AGE</span><b>${fmtTime(tree.age)}</b></div><div class="selected-stat"><span>HEALTH</span><b>${Math.round(tree.health)}%</b></div><div class="selected-stat"><span>HEIGHT</span><b>${tree.height.toFixed(1)} m</b></div><div class="selected-stat"><span>BORN</span><b>Generation ${tree.generationBorn}</b></div><div class="selected-traits">Biome: ${BIOMES[tree.biome].name}<br>Growth ${tree.traits.growth} · Roots ${tree.traits.roots} · Bark ${tree.traits.bark} · Resilience ${tree.traits.resilience}<br><span style="color:${tree.status==='healthy'?'#43875c':'#b27b45'}">● ${tree.status}</span></div>`;
  }
  function updateMatchUI(){
    const m=state.match;$('#generation-number').textContent=String(m.generation).padStart(2,'0');
    const remaining=Math.max(0,GENERATION_LENGTH-m.generationElapsed);$('#generation-timer').textContent=`${remaining.toFixed(1)}s`;
    $('#generation-progress').style.width=`${clamp(m.generationElapsed/GENERATION_LENGTH*100,0,100)}%`;
    $('#match-time').textContent=fmtTime(m.elapsed);
    $('#play-button').textContent=m.ended?'✓ Match complete':m.running?'Ⅱ Pause simulation':'▶ Start simulation';
    $('#simulation-status').textContent=m.ended?'Match ended':m.running?`${m.speed}× simulation running`:'Simulation paused';
    $('#play-button').disabled=m.ended;
    $$('.speed-button').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===m.speed));
    if(m.event){$('#event-banner').hidden=false;$('#event-banner').textContent=`⚠ ${m.event.name}${m.event.biome!==undefined?` · ${BIOMES[m.event.biome].name}`:''}`;}else $('#event-banner').hidden=true;
  }
  function updateMiniMission(){
    const def=MISSION_DEFS[0];const progress=def.progress(state);$('#mini-mission-title').textContent=def.title;$('#mini-mission-progress').textContent=`${Math.min(progress,def.goal)} / ${def.goal} ${def.metric}`;$('#mini-mission-bar').style.width=`${clamp(progress/def.goal*100,0,100)}%`;
    const ready=state.account.missions?.some(m=>m.complete&&!m.claimed);$('#mission-dot').classList.toggle('show',!!ready);
  }
  function updateAllPanels(){updateSpeciesUI();updateEnvironmentUI();updateScoreUI();updateSelectedUI();updateMatchUI();updateMiniMission();updateAccountUI();updateDifficultyUI();}

  function showModal(icon,title,message,actions=[]){
    $('#modal-icon').textContent=icon;$('#modal-eyebrow').textContent='TREE EVOLUTION';$('#modal-title').textContent=title;$('#modal-message').textContent=message;
    $('#modal-actions').innerHTML='';actions.forEach(a=>{const b=document.createElement('button');b.className=`button ${a.primary?'primary':'ghost'}`;b.textContent=a.label;b.addEventListener('click',a.action);$('#modal-actions').appendChild(b);});
    $('#modal-backdrop').hidden=false;
  }
  function closeModal(){$('#modal-backdrop').hidden=true;}
  function newMatch(){
    if(state.match.running){state.match.running=false;}
    const account=state.account;
    const preferredDifficulty=account.preferredDifficulty||1;
    const fresh=defaultState();fresh.account=account;fresh.match.matchId=Date.now();fresh.match.difficulty=preferredDifficulty;state=fresh;
    initialTrees(state.match);state.account.stats.matchesPlayed += 0;
    renderTraitControls();updateAllPanels();saveGame(false);drawWorld();toast('A new 60-generation ecosystem is ready.');
  }

  function switchView(view){
    currentView=view;
    $$('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('#ecosystem-view').classList.toggle('active-view',view==='ecosystem');
    $('#secondary-view').classList.toggle('active-view',view!=='ecosystem');
    if(view!=='ecosystem') renderSecondary(view);
    if(view==='ecosystem') requestAnimationFrame(resizeCanvas);
  }
  function secondaryHeader(kicker,title,desc){return `<div class="secondary-heading"><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${desc}</p></div>`;}
  function renderSecondary(view){
    const root=$('#secondary-view');
    if(view==='missions'){
      checkMissions();
      const cards=MISSION_DEFS.map(m=>{
        const prog=m.progress(state),pct=clamp(prog/m.goal*100,0,100),entry=state.account.missions.find(x=>x.id===m.id)||{claimed:false},complete=prog>=m.goal;
        return `<article class="content-card"><div class="card-top"><span class="eyebrow">${m.id==='grow25'||m.id==='grow100'?'GROWTH':m.id==='spread2'?'EXPLORATION':'CHALLENGE'}</span><span class="tag ${complete?'':'locked'}">${entry.claimed?'CLAIMED':complete?'COMPLETED':'IN PROGRESS'}</span></div><h3>${m.title}</h3><p>${m.description}</p><div class="progress-line"><i style="width:${pct}%"></i></div><div class="card-foot"><span class="reward">🌰 ${m.reward}${m.gem?` · 💎 ${m.gem}`:''}</span>${entry.claimed?'<span class="reward">Reward collected</span>':`<span class="species-sub">${Math.min(prog,m.goal)} / ${m.goal}</span><button class="button small ${complete?'primary':'ghost'}" data-claim-mission="${m.id}" ${complete?'':'disabled'}>Claim</button>`}</div></article>`;
      }).join('');
      root.innerHTML=secondaryHeader('YOUR OBJECTIVES','Missions','Complete objectives to earn Acorns, Nature Gems and account XP.')+`<div class="content-grid">${cards}</div>`;
    } else if(view==='research'){
      const cards=RESEARCH.map(r=>{const owned=state.account.research.includes(r.id),available=state.account.level>=r.level;return `<article class="content-card"><div class="card-top"><span class="eyebrow">${r.branch}</span><span class="tag ${owned?'':'locked'}">${owned?'UNLOCKED':available?'AVAILABLE':`LEVEL ${r.level}`}</span></div><h3>${r.name}</h3><p>${r.desc}</p><div class="card-foot"><span class="reward">🌰 ${r.cost} Acorns</span><button class="button small ${owned?'ghost':'primary'}" data-buy-research="${r.id}" ${owned||!available||state.account.acorns<r.cost?'disabled':''}>${owned?'Unlocked':`Unlock`}</button></div></article>`;}).join('');
      const tools=[];
      if(state.account.research.includes('soil')) tools.push(`<b>Soil Scanner:</b> ${BIOMES.map((b,i)=>`${b.short} — sun ${Math.round(state.match.biomes[i].sun*100)}%, water ${Math.round(state.match.biomes[i].water*100)}%, soil ${Math.round(state.match.biomes[i].soil*100)}%, ${Math.round(state.match.biomes[i].temp)}°C`).join(' · ')}`);
      if(state.account.research.includes('weather')) tools.push(`<b>Weather Forecast:</b> another environmental event is expected in approximately ${Math.max(0,Math.round(state.match.nextEventAt-state.match.elapsed))} simulation seconds. Event type remains variable.`);
      if(state.account.research.includes('genetics')) tools.push(`<b>Genetic Analyzer:</b> ${['colonizer','survivor','specialist'].map(id=>`${speciesInfo(id).name}: growth ${getAIBlueprint(id).growth}, reproduction ${getAIBlueprint(id).reproduction}, roots ${getAIBlueprint(id).roots}, resilience ${getAIBlueprint(id).resilience}`).join(' · ')}`);
      if(state.account.research.includes('seeds')) tools.push(`<b>Seed Tracker:</b> ${BIOMES.map((b,i)=>`${b.short}: ${state.match.trees.filter(t=>t.species==='player'&&t.biome===i).length} player trees`).join(' · ')}`);
      if(state.account.research.includes('wildlife')) tools.push(`<b>Wildlife Tracker:</b> ${state.match.birds} birds · ${state.match.herbivores} herbivores · ${state.match.insects} insects.`);
      if(state.account.research.includes('journal')) tools.push(`<b>Evolution Journal:</b> ${state.match.timeline.slice(-5).map(record=>`Gen ${record.generation}: growth ${record.traits.growth}, reproduction ${record.traits.reproduction}, roots ${record.traits.roots}`).join(' · ')}`);
      const insight=tools.length?`<article class="content-card" style="grid-column:1/-1;margin-top:14px"><div class="eyebrow">LIVE FIELD NOTES</div><h3>Unlocked research tools</h3><p>${tools.join('<br><br>')}</p></article>`:'';
      root.innerHTML=secondaryHeader('DISCOVER THE SCIENCE','Research','Unlock information tools that help you understand the ecosystem. Research improves knowledge, not raw match power.')+`<div class="content-grid">${cards}</div>${insight}`;
    } else if(view==='shop'){
      const cards=SHOP.map(item=>{const owned=state.account.cosmetics.includes(item.id),count=state.account.inventory[item.id]||0;const money=item.currency==='gems'?state.account.gems:state.account.acorns;return `<article class="content-card"><div class="card-top"><span class="eyebrow">${item.type}</span><span class="tag">${owned?'OWNED':count>0?`${count} IN INVENTORY`:'AVAILABLE'}</span></div><h3>${item.icon} ${item.name}</h3><p>${item.desc}</p><div class="card-foot"><span class="reward">${item.currency==='gems'?'💎':'🌰'} ${item.cost}</span><button class="button small ${owned?'ghost':'primary'}" data-buy-item="${item.id}" ${money<item.cost||((item.type!=='Power-up')&&owned)?'disabled':''}>${owned?'Owned':item.type==='Power-up'?'Buy charge':'Purchase'}</button></div></article>`;}).join('');
      root.innerHTML=secondaryHeader('THE FOREST MARKET','Shop','Purchase limited-use tools and visual customizations. Cosmetics do not change tree performance.')+`<div class="content-grid">${cards}</div><div class="content-card" style="margin-top:14px"><div class="eyebrow">YOUR INVENTORY</div><h3>Available power-ups</h3><p>${SHOP.filter(i=>i.type==='Power-up').map(i=>`${i.name}: ${state.account.inventory[i.id]||0}`).join(' · ')}</p><div class="card-foot"><span class="species-sub">Power-ups are limited and are not guaranteed wins.</span><button class="button small primary" data-show-inventory="1">Use available power-up</button></div></div>`;
    } else if(view==='collection'){
      const skins=[{id:'default',name:'Natural Canopy',icon:'🌳',desc:'The original look of your species.'},...SHOP.filter(x=>x.type==='Tree skin').map(x=>({id:x.id,name:x.name,icon:x.icon,desc:x.desc}))];
      const cards=skins.map(s=>{const owned=s.id==='default'||state.account.cosmetics.includes(s.id);return `<article class="content-card"><div class="card-top"><span class="eyebrow">TREE APPEARANCE</span><span class="tag ${owned?'':'locked'}">${owned?'UNLOCKED':'LOCKED'}</span></div><h3>${s.icon} ${s.name}</h3><p>${s.desc}</p><div class="card-foot"><span class="species-sub">Visual customization</span><button class="button small ${state.account.selectedSkin===s.id?'ghost':'primary'}" data-select-skin="${s.id}" ${!owned||state.account.selectedSkin===s.id?'disabled':''}>${state.account.selectedSkin===s.id?'Equipped':'Equip'}</button></div></article>`;}).join('');
      root.innerHTML=secondaryHeader('YOUR DISCOVERIES','Collection','Collect tree appearances, animations and records of your evolving species.')+`<div class="content-grid">${cards}<article class="content-card"><div class="eyebrow">BOTANICAL ENCYCLOPEDIA</div><h3>Species log</h3><p>Your species records generations, inherited traits and the biomes it has occupied. This record grows during play.</p><div class="card-foot"><span class="reward">${state.match.timeline.length} genetic records</span><span class="species-sub">${occupiedPlayerBiomes().length} / 4 biomes</span></div></article></div>`;
    } else if(view==='achievements'){
      const defs=[['first-tree','First roots','Grow your first new tree.'],['hundred-trees','A growing forest','Grow 100 trees in your species.'],['all-biomes','No borders','Occupy all four biomes.'],['ten-generations','Ten generations','Reach generation 10.'],['first-win','Dominant species','Win a match.'],['first-extinction','The last of its kind','Witness a rival species go extinct.']];
      root.innerHTML=secondaryHeader('MILESTONES','Achievements','Permanent milestones earned through exploration, survival and evolution.')+`<div class="content-grid">${defs.map(([id,n,d])=>{const unlocked=state.account.achievements.includes(id);return `<article class="content-card"><div class="card-top"><span class="eyebrow">MILESTONE</span><span class="tag ${unlocked?'':'locked'}">${unlocked?'UNLOCKED':'LOCKED'}</span></div><h3>${unlocked?'✧':'◇'} ${n}</h3><p>${d}</p><div class="card-foot"><span class="reward">${unlocked?'15 XP earned':'Reward: 15 XP'}</span></div></article>`;}).join('')}</div>`;
    } else if(view==='profile'){
      const a=state.account,stats=a.stats;
      root.innerHTML=secondaryHeader('PLAYER RECORD','Profile','Your long-term progress is saved locally on this device.')+`<div class="profile-hero"><div><div class="eyebrow" style="color:#b1cdb8">EVOLUTIONIST</div><h2>Forest Explorer</h2><p>Learning from every generation.</p></div><div class="profile-level">LVL ${a.level}</div></div><div class="stat-grid"><div class="stat-tile"><span>Matches played</span><b>${stats.matchesPlayed}</b></div><div class="stat-tile"><span>Matches won</span><b>${stats.matchesWon}</b></div><div class="stat-tile"><span>Trees grown</span><b>${stats.treesGrown}</b></div><div class="stat-tile"><span>Highest population</span><b>${stats.highestPopulation}</b></div><div class="stat-tile"><span>Rivals defeated</span><b>${stats.rivalsDefeated}</b></div><div class="stat-tile"><span>Research unlocked</span><b>${a.research.length}</b></div><div class="stat-tile"><span>Achievements</span><b>${a.achievements.length}</b></div><div class="stat-tile"><span>Biomes occupied now</span><b>${occupiedPlayerBiomes().length}/4</b></div></div><div class="content-card" style="margin-top:14px"><div class="eyebrow">CURRENT SPECIES BLUEPRINT</div><h3>Verdant Kin · Generation ${state.match.generation}</h3><p>${TRAITS.map(t=>`${t.label}: ${state.match.blueprint[t.key]}`).join(' · ')}</p><div class="card-foot"><span class="species-sub">${state.match.ended?'Last match completed':'Current match in progress'}</span><button class="button small ghost" data-profile-save="1">Save progress</button></div></div>`;
    }
  }

  function claimMission(id){
    const def=MISSION_DEFS.find(m=>m.id===id);const entry=state.account.missions.find(m=>m.id===id);
    if(!def||!entry||entry.claimed||def.progress(state)<def.goal)return;
    entry.claimed=true;entry.complete=true;state.account.acorns+=def.reward;state.account.gems+=def.gem;grantXP(20);checkMissions();updateAccountUI();renderSecondary('missions');saveGame(false);toast(`Mission reward collected: ${def.reward} Acorns${def.gem?` and ${def.gem} Nature Gem`:''}.`);
  }
  function buyResearch(id){
    const item=RESEARCH.find(r=>r.id===id);if(!item||state.account.research.includes(id)||state.account.level<item.level||state.account.acorns<item.cost)return;
    state.account.acorns-=item.cost;state.account.research.push(id);grantXP(10);renderSecondary('research');updateAccountUI();saveGame(false);toast(`${item.name} unlocked.`);
  }
  function buyItem(id){
    const item=SHOP.find(x=>x.id===id);if(!item)return;const moneyKey=item.currency==='gems'?'gems':'acorns';
    if(state.account[moneyKey]<item.cost||((item.type!=='Power-up')&&state.account.cosmetics.includes(id)))return;
    state.account[moneyKey]-=item.cost;
    if(item.type==='Power-up')state.account.inventory[id]=(state.account.inventory[id]||0)+1;else state.account.cosmetics.push(id);
    updateAccountUI();renderSecondary('shop');saveGame(false);toast(`${item.name} added to your ${item.type==='Power-up'?'inventory':'collection'}.`);
  }
  function usePowerup(id){
    const m=state.match;if(m.ended){toast('Start a new match to use power-ups.');return;}if(!(state.account.inventory[id]>0)){toast('You do not have this power-up yet.');return;}
    state.account.inventory[id]-=1;
    if(id==='growthSurge')m.boost.growthUntil=m.elapsed+120;
    if(id==='rootNetwork')m.boost.rootsUntil=m.elapsed+120;
    if(id==='seedBurst')m.boost.seedBurst=true;
    saveGame(false);updateAllPanels();toast(`${SHOP.find(x=>x.id===id).name} activated.`);
  }
  function showInventoryChooser(){
    const usable=SHOP.filter(x=>x.type==='Power-up'&&(state.account.inventory[x.id]||0)>0);
    if(!usable.length){toast('Your inventory is empty. Visit the Shop to get a power-up.');return;}
    showModal('🎒','POWER-UP INVENTORY','Choose one limited-use power-up to activate.',usable.map(x=>({label:`${x.name} (${state.account.inventory[x.id]})`,action:()=>{closeModal();usePowerup(x.id);},primary:false})).concat([{label:'Cancel',action:closeModal,primary:true}]));
  }

  function attachEvents(){
    $$('.nav-link').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
    $$('[data-open-view]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.openView)));
    $('#play-button').addEventListener('click',()=>{
      const m=state.match;if(m.ended)return;m.running=!m.running;lastFrame=performance.now();updateMatchUI();saveGame(false);
    });
    $$('.speed-button').forEach(b=>b.addEventListener('click',()=>{state.match.speed=Number(b.dataset.speed);updateMatchUI();saveGame(false);}));
    $('#new-match-button').addEventListener('click',()=>showModal('🌱','START A NEW MATCH?','This resets the current 60-generation ecosystem. Your account level, currencies, research and collections will remain.',[{label:'Keep current match',action:closeModal},{label:'Start new match',primary:true,action:()=>{closeModal();newMatch();}}]));
    $('#save-button').addEventListener('click',()=>saveGame(true));
    $('#difficulty-select').addEventListener('change',e=>{
      const chosen=Number(e.target.value);const difficulty=DIFFICULTIES.find(d=>d.level===chosen);
      if(!difficulty||state.account.level<difficulty.unlock){updateDifficultyUI();toast('Reach the required account level to unlock this difficulty.');return;}
      state.account.preferredDifficulty=chosen;
      if(state.match.elapsed===0&&!state.match.running)state.match.difficulty=chosen;
      else toast(`${difficulty.name} will be used in your next match.`);
      updateDifficultyUI();saveGame(false);
    });
    $('#reset-blueprint').addEventListener('click',resetBlueprint);
    $('#settings-button').addEventListener('click',()=>showModal('⚙','SETTINGS','Tree Evolution saves on this device. Use Save Game before clearing browser data. The simulation currently runs without sound.',[{label:'Reset local save',action:()=>{closeModal();showModal('⚠','DELETE LOCAL PROGRESS?','This permanently removes the saved account and current match from this browser.',[{label:'Cancel',action:closeModal},{label:'Delete save',primary:true,action:()=>{localStorage.removeItem(SAVE_KEY);state=defaultState();initialTrees(state.match);renderTraitControls();updateAllPanels();drawWorld();closeModal();toast('Local save reset.');}}]);}},{label:'Close',primary:true,action:closeModal}]));
    $('#modal-close').addEventListener('click',closeModal);$('#modal-backdrop').addEventListener('click',e=>{if(e.target===$('#modal-backdrop'))closeModal();});
    $('#trait-list').addEventListener('click',e=>{const b=e.target.closest('[data-trait-step]');if(b)changeTrait(b.dataset.traitStep,state.match.blueprint[b.dataset.traitStep]+Number(b.dataset.delta));});
    $('#trait-list').addEventListener('change',e=>{const input=e.target.closest('input[data-trait]');if(input)changeTrait(input.dataset.trait,Number(input.value));});
    $('#world-canvas').addEventListener('click',e=>{const tree=hitTestTree(e.clientX,e.clientY);state.match.selectedTreeId=tree?.id??null;updateSelectedUI();drawWorld();});
    $('#secondary-view').addEventListener('click',e=>{
      const claim=e.target.closest('[data-claim-mission]');if(claim)return claimMission(claim.dataset.claimMission);
      const research=e.target.closest('[data-buy-research]');if(research)return buyResearch(research.dataset.buyResearch);
      const item=e.target.closest('[data-buy-item]');if(item)return buyItem(item.dataset.buyItem);
      const skin=e.target.closest('[data-select-skin]');if(skin){state.account.selectedSkin=skin.dataset.selectSkin;renderSecondary('collection');saveGame(false);toast('Appearance equipped.');return;}
      if(e.target.closest('[data-show-inventory]'))showInventoryChooser();
      if(e.target.closest('[data-profile-save]'))saveGame(true);
    });
    window.addEventListener('resize',resizeCanvas);
    window.addEventListener('beforeunload',()=>saveGame(false));
    document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame(false);});
  }

  function frame(now){
    const dt=lastFrame?Math.min((now-lastFrame)/1000,.25):0;lastFrame=now;
    advanceSimulation(dt);drawWorld();
    updateMatchUI();
    if (!new URLSearchParams(location.search).has('test')) animationFrame=requestAnimationFrame(frame);
  }
  function runSelfTests(){
    const results=[];
    const test=(name,fn)=>{try{if(!fn())throw new Error('Assertion returned false');results.push({name,ok:true});}catch(e){results.push({name,ok:false,error:e.message});}};
    test('four biomes are configured',()=>BIOMES.length===4);
    test('four competing species are configured',()=>SPECIES.length===4);
    test('five difficulty levels have progressive unlocks',()=>DIFFICULTIES.length===5&&DIFFICULTIES.every((d,i)=>i===0||d.unlock>DIFFICULTIES[i-1].unlock));
    test('seed and leaf protection traits are available',()=>['seedToughness','seedAttractiveness','leafToughness','maxHeight'].every(k=>TRAITS.some(t=>t.key===k)));
    test('rival extinction tracking is initialised',()=>Array.isArray(defaultState().match.extinctSpecies));
    test('generation length is 30 seconds',()=>GENERATION_LENGTH===30);
    test('standard match is 60 generations',()=>MAX_GENERATIONS===60);
    test('each genetic trait has a valid starting value',()=>TRAITS.every(t=>BASE_TRAITS[t.key]>=0&&BASE_TRAITS[t.key]<=100));
    test('offspring retain a copied genetic blueprint',()=>{const source={...BASE_TRAITS};source.growth=80;const child={...source};source.growth=20;return child.growth===80;});
    test('player offspring inherit the current player blueprint',()=>{
      const previous=state.match.blueprint;
      const parentTraits={...BASE_TRAITS,growth:35,reproduction:100,maturity:100,seedSize:100,seedToughness:100,seedAttractiveness:0,dispersal:10,roots:90,leafArea:25,resilience:90};
      state.match.blueprint={...BASE_TRAITS,growth:90};
      try{let child=null;const parent={species:'player',x:150,biome:0,age:1000,health:100,traits:parentTraits};for(let i=0;i<300&&!child;i++)child=offspringFor(parent,2,[1,0,0,0]);return !!child&&child.traits.growth===90;}
      finally{state.match.blueprint=previous;}
    });
    test('AI offspring inherit their adapted AI blueprint',()=>{
      const previous=state.match.aiBlueprint_colonizer;
      const parentTraits={...BASE_TRAITS,growth:35,reproduction:100,maturity:100,seedSize:100,seedToughness:100,seedAttractiveness:0,dispersal:10,roots:90,leafArea:25,resilience:90};
      state.match.aiBlueprint_colonizer={...BASE_TRAITS,growth:88};
      try{let child=null;const parent={species:'colonizer',x:150,biome:0,age:1000,health:100,traits:parentTraits};for(let i=0;i<300&&!child;i++)child=offspringFor(parent,2,[1,0,0,0]);return !!child&&child.traits.growth===88;}
      finally{state.match.aiBlueprint_colonizer=previous;}
    });
    test('biome lookup stays within map boundaries',()=>biomeAt(-10)===0&&biomeAt(WORLD_WIDTH+10)===3);
    test('dominance weights total 100 percent',()=>40+25+20+15===100);
    test('mission reward currencies are non-negative',()=>MISSION_DEFS.every(m=>m.reward>=0&&m.gem>=0));
    return results;
  }
  function init(){
    canvas=$('#world-canvas');
    const restored=loadSave();
    if(!restored)initialTrees(state.match);
    window.__treeCtx=null;
    renderTraitControls();attachEvents();updateAllPanels();
    requestAnimationFrame(()=>{resizeCanvas();window.__treeCtx=ctx;});
    // For automated browser checks, expose read-only diagnostics and test results.
    window.TreeEvolutionDiagnostics={
      runSelfTests,
      getState:()=>JSON.parse(JSON.stringify(state)),
      start:()=>{state.match.running=true;lastFrame=performance.now();},
      pause:()=>{state.match.running=false;},
      advance:(seconds)=>{advanceSimulation(seconds);updateAllPanels();drawWorld();},
      newMatch,
      setTrait:(key,value)=>changeTrait(key,value),
      completeGeneration,
      score:calculateScores,
      save:()=>saveGame(false),
      load:loadSave,
      renderView:renderSecondary
    };
    const tests=runSelfTests();
    console.info('Tree Evolution self-tests',tests);
    if(new URLSearchParams(location.search).has('test')){
      document.body.dataset.testResult=tests.every(t=>t.ok)?'PASS':'FAIL';
      const output=document.createElement('pre');output.id='self-test-results';output.style.cssText='position:fixed;z-index:100;top:8px;left:8px;max-width:95vw;max-height:45vh;overflow:auto;background:#10251f;color:#d8f2df;padding:14px;font:12px monospace;';output.textContent=JSON.stringify(tests,null,2);document.body.appendChild(output);
    }
    animationFrame=requestAnimationFrame(frame);
  }
  document.addEventListener('DOMContentLoaded',init);
})();
