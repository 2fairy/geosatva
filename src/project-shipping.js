// Outbound examples from Krasnodar. These are separate tariff tables.
// A mileage rate must never be applied on top of a city-to-city price.
import {readRate} from './project-budget.js';

export const routes={
 gelendzhik:{ru:'Краснодар — Геленджик',en:'Krasnodar — Gelendzhik',link:'https://amlog.ru/krasnodar-gelendzhik/'},
 sochi:{ru:'Краснодар — Сочи',en:'Krasnodar — Sochi',link:'https://amlog.ru/krasnodar-sochi/'},
 distance:{ru:'По расстоянию',en:'By distance',link:'https://truckslogist.ru/tseny/'},
 offer:{ru:'Свой тариф',en:'My carrier quote'},
 pickup:{ru:'Самовывоз',en:'Self pickup'}
};
export const trucks=[
 {tonnes:1.5,gelendzhik:7000,sochi:9000,rate:38,minimum:7000},
 {tonnes:5,gelendzhik:29700,sochi:37400,rate:46,minimum:11000},
 {tonnes:10,gelendzhik:37400,sochi:46200,rate:55,minimum:16000},
 {tonnes:20,gelendzhik:44200,sochi:54100,rate:68,minimum:25000}
];

// A comparison scenario only: weights of glass, packaging and fittings,
// stack heights and site access are not known from the house model.
export function defaultTrip(cover){
 return {route:'gelendzhik',tonnes:cover==='panels'?20:5,trips:1,km:180};
}
const whole=(s,limit)=>/^\d+$/.test(String(s))&&Number(s)>0&&Number(s)<=limit;
// Count only known components. A trip estimate cannot prove packability.
// Wood uses the same nominal density as the editor. The example pile
// supplier gives the shaft mass, not the entire in-ground foundation.
export function pricedLoad(stats,rows){
 const count=key=>rows.find(r=>r.key===key)?.quantity??0;
 if(stats.cover!=='panels')return 0;
 const timber=(count('wood')+count('joists')+count('floor'))*(stats.timberDensity||0);
 return Math.ceil(timber+34*count('pile')+25*count('screed'));
}
export function minimumTrips(kg,tonnes){
 return Math.max(1,Math.ceil(kg/(1000*Number(tonnes))));
}
export function delivery({route,tonnes,trips,km,price,kg=0}){
 const errors=[];
 if(!Object.hasOwn(routes,route))return {subtotal:null,errors:['route']};
 const link=routes[route].link??'';
 if(route==='pickup')return {route,trips:0,perTrip:0,subtotal:0,errors,link};
 if(!whole(trips,99))errors.push('trips');
 const truck=trucks.find(t=>String(t.tonnes)===String(tonnes));
 const offer=route==='offer',distance=route==='distance';
 if(!offer&&!truck)errors.push('tonnes');
 const minTrips=offer||!truck?1:minimumTrips(kg,truck.tonnes);
 if(whole(trips,99)&&Number(trips)<minTrips)errors.push('trips');
 if(distance&&!whole(km,50000))errors.push('km');
 const quoted=offer?readRate(price):null;
 if(offer&&(!Number.isFinite(quoted)||quoted<=0))errors.push('price');
 if(errors.length)return {route,errors,link,subtotal:null,minTrips};
 const perTrip=offer?quoted:distance?Math.max(truck.minimum,truck.rate*Number(km)):truck[route];
 // Keep kopecks until the whole shipment has been priced.
 const subtotal=Math.round(Math.round(perTrip*100)*Number(trips)/100);
 return {route,link,errors,perTrip,trips:Number(trips),subtotal,minTrips,
  ...(!offer?{tonnes:truck.tonnes}:{}),
  ...(distance?{km:Number(km),rate:truck.rate,minimum:truck.minimum}:{})};
}

export function transportTotal(materials,freight){
 if(materials.missing||materials.subtotal==null||freight.subtotal==null)return null;
 const sum=materials.subtotal+freight.subtotal;
 return Number.isSafeInteger(sum)?sum:null;
}
