import {wardrobeNeed} from './space-wardrobe-plan.js';
// Scenario for the space editor. Assumptions, units and sources in
// docs/space-resources.md. No inference about site or appliance capacity.
const notes={
 coast:[
  'Анапа, Туапсе и Сочи различаются по осадкам. Уточните участок.',
  'Проверьте летнее затенение верхних и западных окон.',
  'Влажный приток может не осушать дом. Проверьте вытяжку и осушение.'
 ],
 plain:[
  'Уточните ближайшую станцию и ориентацию остекления.',
  'Проверьте наружное затенение и перегрев верхнего яруса.',
  'Учтите вытяжку из санузла и кухни.'
 ],
 foothills:[
  'Уточните высоту участка, склон и ближайшую станцию.',
  'Проверьте летнее затенение и отвод дождевой воды.',
  'Учтите сушку вещей, вытяжку и риск конденсата.'
 ]
};
const limit=(n,min,max,fallback)=>Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n))):fallback;
const litres=(w,d,h)=>w*d*h/1000; // rectangular packing allowance in centimetres
function household(n,days){
 const dry=n*days*litres(20,15,10),cold=n*days*litres(20,10,10);
 // Reference label, Bosch KTR15NWEB. Count volume equivalents only.
 const fridges=Math.ceil(cold/134);
 const energy={
  refrigeration:fridges*Math.ceil(91000/365),
  lighting:4*8*5,
  router:10*24,
  ventilation:15*24,
  cooking:n*1400*15/60,
  kettle:n*2000*3/60,
  charging:n*10*2
 };
 const wh=Object.values(energy).reduce((sum,v)=>sum+v,0);
 return {dry,cold,fridges,energy,wh};
}

// Unprefixed water and energy refer to the residents throughout the stay.
// Storage is reserved for full occupancy. It excludes water and equipment.
export function spaceResources({people=2,guests=1,days=3,climate='coast',water=55,storageMode='compact'}={}){
 people=limit(people,1,8,2);
 guests=limit(guests,0,4,1);
 days=limit(days,1,14,3);
 water=limit(water,30,150,55);
 if(!['coast','plain','foothills'].includes(climate))climate='coast';
 const peakPeople=people+guests,base=household(people,days),peak=household(peakPeople,days);
 const dailyLitres=people*water,peakDailyLitres=peakPeople*water;
 const {baseStorageLitres,storageLitres}=wardrobeNeed({people,guests,storageMode});
 return {
  people,guests,days,climate,water,peakPeople,climateNotes:[...notes[climate]],
  dailyLitres,peakDailyLitres,litres:dailyLitres*days,peakLitres:peakDailyLitres*days,guestLitres:guests*water*days,
  dailyKwh:base.wh/1000,peakDailyKwh:peak.wh/1000,
  kwh:base.wh*days/1000,peakKwh:peak.wh*days/1000,guestKwh:(peak.wh-base.wh)*days/1000,
  energy:{base:base.energy,peak:peak.energy},fridges:base.fridges,peakFridges:peak.fridges,
  baseFoodLitres:base.dry+base.cold,foodLitres:peak.dry+peak.cold,dryFoodLitres:peak.dry,coldFoodLitres:peak.cold,
  baseStorageLitres,storageLitres
 };
}
