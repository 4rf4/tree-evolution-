TREE EVOLUTION — PLAYABLE WEB GAME (VERSION 1.0)

CONTENTS
- index.html : game interface and layout
- style.css  : responsive visual design
- game.js    : ecosystem simulation, AI species, evolution, missions and saving

HOW TO PLAY
1. Extract the ZIP file into a folder.
2. Open index.html in a modern browser (Chrome, Edge or Firefox).
3. Press “Start simulation”.
4. Use the 16 Evolution Lab controls. Each 10-point trait adjustment costs 1 mutation point. Choose among five difficulty tiers; higher tiers unlock at account levels 5, 12, 25 and 40.
5. A new set of 5 mutation points is provided at the start of each new generation.
6. Choose 1x, 2x or 4x simulation speed. The generation timer scales with the selected speed.
7. Click an individual tree in the world to inspect its age, health, height, biome and inherited traits.
8. Visit Missions, Research, Shop, Collection, Achievements and Profile from the top navigation.

MATCH RULES
- One match is 60 generations.
- Each generation lasts 30 simulation seconds (30 minutes at 1x speed).
- The player competes against The Colonizer, The Survivor and The Specialist. AI blueprints adapt at generation boundaries and inherit those changes through offspring.
- The world has four connected biomes: Dense Forest, Grassland, Wetlands and Highlands.
- The 16 genetic controls cover reproduction, seed size/toughness/animal attraction/dispersal, growth, leaf area/toughness, maximum height, branching, roots, bark, sap toxicity, stress resistance and lifespan.
- Genetic changes update the player's blueprint. New offspring inherit the updated blueprint; existing trees keep their birth traits.
- AI strategies adapt at generation boundaries and their offspring inherit their updated AI blueprint.
- Final dominance score: Population 40%, Territory 25%, Survival 20%, Adaptability 15%.
- Missions are the source of Acorn and Nature Gem rewards. Shop power-ups are limited-use; cosmetics do not change biological performance.

SAVE DATA
The game uses browser localStorage on the current device/browser. Use “Save game” before clearing browser data. The game does not upload data to a server and does not currently synchronize saves between devices.

IMPORTANT SCOPE NOTE
This is a playable first implementation of the described game systems, not a fully content-complete commercial release. Simulation values are prototype balancing values. Art is drawn procedurally on Canvas; there are no external image or audio assets. A network account, cloud save, daily login rewards, rotating daily/weekly mission schedules, seasonal meta-events, detailed replay system, sandbox/custom-match modes, advanced animal ecology, full environment-skin catalogue and production-grade balancing are not included in this first version.

TESTING
The JavaScript contains built-in sanity tests for its core constants and data rules. A Node-based smoke test also runs one complete simulated match. From the project folder run `node smoke-test.cjs`. To show the built-in checks in the browser, open:
  index.html?test=1
The automated check output appears in the upper-left corner. This is a logic sanity suite, not a guarantee of identical performance across every browser or phone.
