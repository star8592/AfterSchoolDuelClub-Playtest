import {SPELLS} from './r226-mage-stage.mjs';
const seg=(clip,at,o={})=>({clip,at,fade:.3,speed:1,from:0,loop:false,...o});
const rest=(at=0,fade=at?.5:0)=>({clip:'Idle',at,fade,speed:1,from:0,loop:true});
export const tracks={};
tracks.fireball=(()=>{const B=SPELLS.fireball;return [rest(0), seg('mage_soell_cast_3', 0.3, { speed: 0.62 }), seg('mage_soell_cast_3', 1.59, { from: 0.8, fade: 0 }), rest(4.0)];})();
tracks.pillar=(()=>{const B=SPELLS.pillar;return [
      rest(0), seg('Charged_Spell_Cast', 0.3, { from: 0.3 }), seg('Charged_Spell_Cast', 0.75, { from: 0.75, speed: 0.36, fade: 0 }),
      seg('Charged_Spell_Cast', 2.92, { from: 1.53, fade: 0 }), seg('Charged_Spell_Cast', 3.26, { from: 1.87, speed: 0.12, fade: 0 }),
      seg('Charged_Spell_Cast', 4.93, { from: 2.07, fade: 0 }), rest(5.4),
    ];})();
tracks.lightning=(()=>{const B=SPELLS.lightning;return [rest(0), seg('mage_soell_cast_3', 0.35, { speed: 0.75 }), seg('mage_soell_cast_3', 1.42, { from: 0.8, speed: 1.3, fade: 0 }), seg('mage_soell_cast_3', 1.6, { from: 1.034, fade: 0 }), rest(3.2, 0.6)];})();
tracks.spikes=(()=>{const B=SPELLS.spikes;return [rest(0), seg('Charged_Ground_Slam', 0.25, { from: 0.2, speed: 1.1 }), seg('Charged_Ground_Slam', 1.75, { from: 1.87, speed: 0.3, fade: 0 }), seg('Charged_Ground_Slam', 3.52, { from: 2.4, fade: 0 }), rest(3.95)];})();
tracks.ice=(()=>{const B=SPELLS.ice;return [rest(0), seg('mage_soell_cast', 0.5, { speed: 0.7 }), seg('mage_soell_cast', 1.54, { from: 0.73, speed: 0.2, fade: 0 }), seg('mage_soell_cast', 2.89, { from: 1.0, speed: 0.8, fade: 0 }), rest(4.3)];})();
tracks.meteor=(()=>{const B=SPELLS.meteor;return [rest(0), seg('Float', 0.4, { fade: 0.6, loop: true }), rest(B.land + 0.15, 0.6)];})();
tracks.missiles=(()=>{const B=SPELLS.missiles;return [rest(0), seg('mage_soell_cast', 0.35, { speed: 0.8 }), seg('mage_soell_cast', 1.2625, { from: 0.73, speed: 0.3, fade: 0 }), seg('mage_soell_cast', 2.1625, { from: 1.0, fade: 0 }), rest(3.2, 0.6)];})();
tracks.blades=(()=>{const B=SPELLS.blades;return [
      rest(0), seg('Charged_Spell_Cast', 0.3, { from: 0.3 }), seg('Charged_Spell_Cast', 0.75, { from: 0.75, speed: 0.6, fade: 0 }),
      seg('Charged_Spell_Cast', 2.05, { from: 1.53, fade: 0 }), seg('Charged_Spell_Cast', 2.39, { from: 1.87, speed: 0.09, fade: 0 }),
      seg('Charged_Spell_Cast', 4.61, { from: 2.07, fade: 0 }), rest(5.1),
    ];})();
