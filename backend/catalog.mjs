export const catalog=[
 {id:'tank',category:'Clothes',name:'White Basic Tank Top',cents:8000},
 {id:'denim',category:'Clothes',name:'Denim Jacket',cents:32000},
 {id:'bamboo',category:'Clothes',name:'Bamboo Underwear',cents:5000},
 {id:'pants',category:'Clothes',name:'Striped Pants',cents:24000},
 {id:'pasta',category:'Food',name:'Fresh Pasta Box',cents:1800},
 {id:'coffee',category:'Food',name:'Coffee Beans - 250g',cents:1400},
 {id:'bread',category:'Food',name:'Sourdough Loaf',cents:800},
 {id:'fruit',category:'Food',name:'Seasonal Fruit Basket',cents:2500},
 {id:'workflow',category:'Services',name:'Operations Workflow Setup',cents:50000}
];
export const money=cents=>'$'+Math.floor(cents/100).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+String(cents%100).padStart(2,'0');
export function calculateInvoice(items,tax=true){
 if(!Array.isArray(items)||items.length<1||items.length>8)throw Object.assign(new Error('Choose between 1 and 8 different items.'),{status:400});
 const seen=new Set();const lines=items.map(item=>{const product=catalog.find(p=>p.id===item.id);if(!product||seen.has(item.id)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)throw Object.assign(new Error('Choose a listed product once, with a quantity between 1 and 20.'),{status:400});seen.add(item.id);return{id:product.id,name:product.name,quantity:item.quantity,unitCents:product.cents,totalCents:product.cents*item.quantity};});
 const subtotalCents=lines.reduce((s,l)=>s+l.totalCents,0),taxCents=tax?Math.round(subtotalCents/10):0;
 return{lines,subtotalCents,taxCents,taxRate:tax?10:0,totalCents:subtotalCents+taxCents};
}
export const legacyInvoice=()=>calculateInvoice([{id:'workflow',quantity:1}],false);
