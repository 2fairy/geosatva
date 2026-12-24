// Packing scenarios only. Dimensions here are centimetres, storage in
// litres, and the cabinet length returned to the layout is in metres.
const litres=(w,d,h)=>w*d*h/1000;
const parcel=litres(40,30,20),personalBag=litres(55,40,20);
const shoesAndTowels=litres(40,20,15)+litres(30,20,10);
const count=(n,min,max,fallback)=>Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n))):fallback;

export function wardrobeNeed({storageMode,people,guests}={}){
 const full=storageMode==='full';
 const shared=(full?2:1)*parcel+litres(30,20,20);
 const resident=shoesAndTowels+(full?3*parcel+litres(50,20,90):parcel+personalBag);
 const visitor=shoesAndTowels+personalBag+(full?litres(60,40,25):0);
 const baseStorageLitres=shared+count(people,1,8,2)*resident;
 return {baseStorageLitres,storageLitres:baseStorageLitres+count(guests,0,4,1)*visitor};
}

// Keep two usable leaves with room for a writing surface. More residents
// add four 40 mm modules per person until the compact run reaches 1.84 m.
export function wardrobeWidth({storageMode,people,cabinetCm}={}){
 if(cabinetCm)return cabinetCm/100;
 if(storageMode==='full')return 2.6;
 return Math.min(46,Math.max(24,19+4*count(people,1,8,2)))*.04;
}
