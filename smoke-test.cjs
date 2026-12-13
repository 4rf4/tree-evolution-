/* Lightweight browser-DOM smoke test. Run with: node smoke-test.cjs */
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');

class FakeClassList {
  constructor(){this.items=new Set();}
  add(v){this.items.add(v);} remove(v){this.items.delete(v);}
  toggle(v,force){if(force===undefined)force=!this.items.has(v);if(force)this.items.add(v);else this.items.delete(v);return force;}
  contains(v){return this.items.has(v);}
}
class FakeElement {
  constructor(id=''){
    this.id=id;this.dataset={};this.style={};this.classList=new FakeClassList();this.children=[];
    this.hidden=false;this.disabled=false;this.value='';this.textContent='';this.innerHTML='';
    this.listeners={};this.width=800;this.height=344;
  }
  addEventListener(name,fn){(this.listeners[name] ||= []).push(fn);}
  appendChild(el){this.children.push(el);return el;}
  setAttribute(k,v){this[k]=v;}
  getAttribute(k){return this[k]??null;}
  querySelector(){return new FakeElement();}
  querySelectorAll(){return [];}
  getBoundingClientRect(){return {width:800,height:344,left:0,top:0};}
  getContext(){return canvasContext;}
  closest(){return null;}
}
const noop=()=>{};
const canvasContext=new Proxy({
  createLinearGradient:()=>({addColorStop:noop}),
  measureText:()=>({width:10}),
  save:noop,restore:noop,beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,
  arc:noop,ellipse:noop,fill:noop,stroke:noop,fillRect:noop,clearRect:noop,
  setLineDash:noop,translate:noop
},{get(target,key){return key in target?target[key]:noop;},set(target,key,value){target[key]=value;return true;}});
const elements=new Map();
function getElement(selector){
  if(!elements.has(selector))elements.set(selector,new FakeElement(selector));
  return elements.get(selector);
}
const rafQueue=[];
const localStore=new Map();
const document={
  body:new FakeElement('body'),hidden:false,
  querySelector:getElement,
  querySelectorAll:()=>[],
  createElement:tag=>new FakeElement(tag),
  addEventListener:(name,fn)=>{if(name==='DOMContentLoaded')document._ready=fn;},
  _ready:null
};
const window={devicePixelRatio:1,addEventListener:noop,TreeEvolutionDiagnostics:null,__treeCtx:null};
const context={
  console,document,window,location:{search:'?test=1'},URLSearchParams,
  localStorage:{getItem:key=>localStore.get(key)||null,setItem:(key,value)=>localStore.set(key,value),removeItem:key=>localStore.delete(key)},
  performance:{now:()=>1000},requestAnimationFrame:fn=>{rafQueue.push(fn);return rafQueue.length;},
  cancelAnimationFrame:noop,Math,Date,JSON,Set,Map,Array,Object,String,Number,Boolean,Error,
  setTimeout,clearTimeout,consoleError:console.error
};
vm.createContext(context);
const source=fs.readFileSync(path.join(__dirname,'game.js'),'utf8');
vm.runInContext(source,context,{filename:'game.js'});
assert.equal(typeof document._ready,'function','DOMContentLoaded handler is registered');
document._ready();
while(rafQueue.length){const callback=rafQueue.shift();callback(1000);}
const diagnostics=window.TreeEvolutionDiagnostics;
assert.ok(diagnostics,'diagnostic API is exposed');
for(const view of ['missions','research','shop','collection','achievements','profile']) diagnostics.renderView(view);
const checks=diagnostics.runSelfTests();
assert.ok(checks.every(x=>x.ok),JSON.stringify(checks.filter(x=>!x.ok)));
let snapshot=diagnostics.getState();
assert.equal(snapshot.match.trees.length,4,'four starting trees exist');
assert.equal(snapshot.match.generation,1,'match starts at generation 1');
assert.equal(snapshot.match.mutationPoints,5,'five mutation points are allocated at match start');
assert.equal(snapshot.match.trees.filter(t=>t.species==='player').length,1,'player starts with one tree');
assert.equal(snapshot.match.trees.filter(t=>t.species!=='player').length,3,'three AI rivals start in the world');
const initialTraits=snapshot.match.trees.find(t=>t.species==='player').traits;
diagnostics.setTrait('growth',60);
snapshot=diagnostics.getState();
assert.equal(snapshot.match.blueprint.growth,60,'blueprint mutation changes the genetic plan');
assert.equal(snapshot.match.mutationPoints,4,'one 10-point trait adjustment costs one mutation point');
assert.equal(snapshot.match.trees.find(t=>t.species==='player').traits.growth,initialTraits.growth,'existing tree phenotype is unchanged by blueprint mutation');
const aiReproductionBefore=snapshot.match.aiBlueprint_colonizer.reproduction;
diagnostics.start();
diagnostics.advance(30);
snapshot=diagnostics.getState();
assert.equal(snapshot.match.generation,2,'30 simulation seconds advance one generation');
assert.ok(snapshot.match.aiBlueprint_colonizer.reproduction>aiReproductionBefore,'AI genetics adapt at a generation boundary');
assert.equal(snapshot.match.mutationPoints,5,'mutation points reset at the next generation');
assert.ok(snapshot.match.trees.every(t=>t.traits && typeof t.traits.growth==='number'),'all living trees retain trait data');
assert.ok(diagnostics.score().every(r=>Number.isFinite(r.score) && r.score>=0 && r.score<=100),'dominance scores stay within 0–100');
diagnostics.pause();
// Run an entire standard-length match in simulation time.
diagnostics.newMatch();
diagnostics.start();
for(let generation=0; generation<60; generation++) diagnostics.advance(30);
snapshot=diagnostics.getState();
assert.equal(snapshot.match.generation,60,'a standard match reaches generation 60');
assert.equal(snapshot.match.elapsed,1800,'a standard match represents 30 simulation minutes');
assert.equal(snapshot.match.ended,true,'the match ends after the final generation');
assert.ok(Array.isArray(snapshot.match.score) && snapshot.match.score.length===4,'final dominance results are generated for all four species');
assert.ok(snapshot.match.score.every(r=>Number.isFinite(r.score)),'all final scores are finite');
assert.ok(snapshot.account.stats.matchesPlayed>=1,'completed match is added to account statistics');
diagnostics.save();
assert.ok(localStore.has('treeEvolutionSaveV1'),'game state is persisted to local storage');
const legacy=JSON.parse(localStore.get('treeEvolutionSaveV1'));
delete legacy.account.stats.eventsSurvived;
delete legacy.account.preferredDifficulty;
delete legacy.match.difficulty;
delete legacy.match.extinctSpecies;
for(const tree of legacy.match.trees){delete tree.traits.seedToughness;delete tree.traits.seedAttractiveness;delete tree.traits.leafToughness;delete tree.traits.maxHeight;}
localStore.set('treeEvolutionSaveV1',JSON.stringify(legacy));
assert.equal(diagnostics.load(),true,'a prior-version save can be loaded');
snapshot=diagnostics.getState();
assert.equal(typeof snapshot.account.stats.eventsSurvived,'number','new account statistics are migrated');
assert.equal(typeof snapshot.match.blueprint.maxHeight,'number','new blueprint traits are migrated');
assert.ok(snapshot.match.trees.every(t=>typeof t.traits.leafToughness==='number'),'tree phenotypes are safely migrated');
console.log('PASS — browser smoke test, full-match simulation and save migration');
console.log(`${checks.length} built-in sanity tests passed.`);
console.log('Additional checks passed: all six secondary screens render, initial populations, mutation cost, phenotype permanence, AI adaptation, generation progression, trait storage, score bounds, 60-generation completion, match duration, final leaderboard, local save and prior-save migration.');
