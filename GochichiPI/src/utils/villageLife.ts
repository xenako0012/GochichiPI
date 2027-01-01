export const CROPS={zanahoria:{name:'Zanahoria reliquia',minutes:30,coins:18,color:'#e07a2f'},calabaza:{name:'Calabaza luna',minutes:120,coins:45,color:'#d97706'},baya:{name:'Baya del claro',minutes:60,coins:28,color:'#c74322'}} as const;
export type CropId=keyof typeof CROPS;
export interface Plot{slot:number;cropId:CropId|null;plantedAt:string|null;wateredAt:string|null;stage:number;ready:boolean}
export function cropStage(cropId:CropId,plantedAt:Date,wateredAt:Date|null,now=new Date()){const total=CROPS[cropId].minutes*60000;const bonus=wateredAt?total*0.25:0;const p=Math.min(1,Math.max(0,(now.getTime()-plantedAt.getTime()+bonus)/total));return{stage:p>=1?3:p>=0.66?2:p>=0.33?1:0,ready:p>=1,progress:p}}
export type VillageEventId='aurora'|'estrellas'|'cerezos'|'festival';
export function villageEventForDate(d=new Date()):{id:VillageEventId;name:string;description:string}{
 const m=d.getMonth()+1,day=d.getDate();
 if(m>=3&&m<=4)return{id:'cerezos',name:'Cerezos en flor',description:'Pétalos rosas sobre los senderos y fotos junto al río.'};
 if(m===8&&day>=10&&day<=14)return{id:'estrellas',name:'Lluvia de estrellas',description:'De noche caen estrellas fugaces sobre la plaza.'};
 if(m===12||m===1)return{id:'aurora',name:'Aurora boreal',description:'Luces verdes y violetas bailan sobre los tejados de noche.'};
 return{id:'festival',name:'Festival del claro',description:'Día de plaza con tus vecinos usuarios en el poblado.'};
}
export const NPCS=[
 {id:'brisa',name:'Brisa',role:'Guardiana del huerto',color:'#4f772d',lines:['El huerto crece mejor si riegas antes de que caiga la noche.','Los vecinos de verdad son las personas que viven en las parcelas. Yo cuido el camino.','Si ves pétalos, es temporada de cerezos.']},
 {id:'tomas',name:'Tomás',role:'Pescador del río',color:'#2b6cb0',lines:['Pesca cuando la aguja pase por la zona dorada. Sin prisa.','En lluvia de estrellas los peces saltan más.','La tienda y los encargos siguen en el libro.']},
 {id:'luna',name:'Luna',role:'Cronista de eventos',color:'#7658b3',lines:['Anoto auroras, cerezos y noches de estrellas en la bitácora.','Tu interior se guarda en MySQL para cuando vuelvas a tu casa.','Un festival no necesita permiso, solo vecinos.']},
] as const;
export function fishingResult(position:number){const d=Math.abs(position-50);return d<=6?{label:'Pez reliquia',coins:30}:d<=16?{label:'Trucha del claro',coins:16}:d<=28?{label:'Pez común',coins:7}:{label:'Se escapó',coins:0}}
