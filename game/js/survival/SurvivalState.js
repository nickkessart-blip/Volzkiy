(function(R){
  'use strict';
  R.hash=function(value){let n=2166136261;for(const c of String(value)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;};
  R.random=function(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
  R.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  R.Inventory=class Inventory{
    constructor(rules,limit=24,mass=22){this.rules=rules;this.limit=limit;this.maxMass=mass;this.slots=[];this.onChange=()=>{};}
    count(id){return this.slots.reduce((n,s)=>n+(s.id===id?s.qty:0),0);}
    weight(){return this.slots.reduce((n,s)=>n+this.rules.items[s.id].mass*s.qty,0);}
    has(needs){return Object.entries(needs).every(([id,n])=>this.count(id)>=n);}
    clone(){const copy=new R.Inventory(this.rules,this.limit,this.maxMass);copy.slots=JSON.parse(JSON.stringify(this.slots));return copy;}
    add(id,qty=1,meta={}){
      const item=this.rules.items[id];if(!item||!Number.isInteger(qty)||qty<1)return 0;
      let left=Math.min(qty,Math.max(0,Math.floor((this.maxMass-this.weight()+1e-6)/Math.max(.001,item.mass))));const acceptedLimit=left;
      const same=s=>s.id===id&&(s.spice||'')===(meta.spice||'')&&(!item.life||(Math.abs((s.born||0)-(meta.born||0))<.001&&Math.abs((s.coldCredit||0)-(meta.coldCredit||0))<.001));
      for(const s of this.slots){if(!same(s))continue;const n=Math.min(left,item.stack-s.qty);s.qty+=n;left-=n;if(!left)break;}
      while(left>0&&this.slots.length<this.limit){const n=Math.min(left,item.stack);this.slots.push({id,qty:n,born:item.life?(meta.born||0):0,spice:meta.spice||'',...(meta.coldCredit?{coldCredit:meta.coldCredit}:{})});left-=n;}
      if(acceptedLimit!==left)this.onChange();return acceptedLimit-left;
    }
    remove(id,qty=1){if(!Number.isInteger(qty)||qty<0||this.count(id)<qty)return false;for(let i=this.slots.length-1;i>=0&&qty;i--){const s=this.slots[i];if(s.id!==id)continue;const n=Math.min(s.qty,qty);s.qty-=n;qty-=n;if(!s.qty)this.slots.splice(i,1);}this.onChange();return true;}
    consume(needs){if(!this.has(needs))return false;for(const [id,n]of Object.entries(needs))this.remove(id,n);return true;}
    transferTo(other,index,qty=1){const slot=this.slots[index];if(!slot||!Number.isInteger(qty)||qty<1)return 0;const n=other.add(slot.id,Math.min(slot.qty,qty),slot);slot.qty-=n;if(!slot.qty)this.slots.splice(index,1);this.onChange();return n;}
    restore(slots){
      if(!Array.isArray(slots)||slots.length>256)throw new Error('Неверный инвентарь.');
      const copy=new R.Inventory(this.rules,this.limit,this.maxMass);
      for(const s of slots){if(!this.rules.items[s.id]||!Number.isInteger(s.qty)||s.qty<1||s.qty>1000||!Number.isFinite(s.born)||s.born<0||(s.coldCredit!==undefined&&(!Number.isFinite(s.coldCredit)||s.coldCredit<0))||!['','salt','pepper','spice_herb'].includes(s.spice||''))throw new Error('Неверный предмет сохранения.');if(copy.add(s.id,s.qty,s)!==s.qty)throw new Error('Инвентарь превышает вместимость.');}
      this.slots=copy.slots;this.onChange();
    }
  };
  R.SurvivalState=class SurvivalState{
    constructor(rules,seed=839174){
      this.rules=rules;this.seed=seed>>>0;this.hours=0;this.inventory=new R.Inventory(rules);this.storage=new R.Inventory(rules,100,500);this.fridge=new R.Inventory(rules,16,40);
      this.vitals={health:100,water:2.2,energy:2200,stamina:100,fatigue:0,body:36.8,wet:0,illness:0,bleed:0,exposure:0};
      this.money=75;this.reputation={settlers:0,raiders:-100};this.flags={};this.questIndex=0;this.questProgress={};this.log=[];this.containers={};this.crops={};this.job=null;this.fireHours=0;this.cookCount=0;this.deaths=0;this.stats={kills:0,animals:0,looted:0};
      this.power={selected:'kitchen',capacity:1,repaired:false,pump:false,tank:0,progress:0,coldUntil:0};this.side={};this.trust={grandma:0,mechanic:0,caretaker:0,portkeeper:0};this.elevators={};this.onMessage=()=>{};this.onEvent=()=>{};
      this.inventory.onChange=()=>this.reconcileEquipment();for(const [id,n]of Object.entries(rules.starter))this.inventory.add(id,n,{born:0});
    }
    message(text){this.log.unshift({hours:this.hours,text});this.log=this.log.slice(0,60);this.onMessage(text);}
    reconcileEquipment(){if(!this.inventory.count('warm_coat'))this.flags.coat=false;if(!this.inventory.count('mask'))this.flags.mask=false;}
    season(){return this.rules.seasons[Math.floor(this.hours/(24*14))%4];}
    powered(clock){return clock>=20||clock<6;}
    circuit(id,clock){return this.powered(clock)&&(id===this.power.selected||(this.power.capacity>1&&id==='kitchen'));}
    selectPower(id){if(!['kitchen','pump','lights'].includes(id))return false;if(id==='pump'&&!this.power.pump){this.message('Насос неисправен: нужен фильтр и провод у смотрителя.');return false;}this.power.selected=id;this.message('Ночная нагрузка: '+({kitchen:'кухня и холодильник',pump:'накопитель воды',lights:'дворовое освещение'})[id]+'.');return true;}
    repairPump(){if(this.power.pump)return false;if(!this.inventory.consume({filter:1,wire:1})){this.message('Для насоса нужны сменный фильтр и провод.');return false;}this.power.pump=true;this.trust.caretaker+=10;this.message('Фильтр заменён. Выберите насос в щитке: за час он заполнит одну бутылку.');return true;}
    upgradePower(){if(this.power.repaired)return false;if(!this.inventory.count('tools')||!this.inventory.consume({wire:2,scrap:2,tape:1})){this.message('Нужны инструменты, провод ×2, лом ×2 и изолента.');return false;}this.power.repaired=true;this.power.capacity=2;this.message('Ввод восстановлен. Кухня теперь работает вместе с выбранной второй нагрузкой.');return true;}
    collectWater(){const copy=this.inventory.clone();if(this.power.tank<.5||!copy.remove('bottle',1)||copy.add('water',1,{born:this.hours})!==1){this.message('Нужны пустая бутылка, место и хотя бы 0,5 л в накопителе.');return false;}this.power.tank-=.5;this.inventory.slots=copy.slots;this.event('water','pump');this.message('Из накопителя набрано 0,5 л чистой воды.');return true;}
    tickPower(dt,clock){const h=dt/100;if(this.circuit('kitchen',clock))this.power.coldUntil=this.hours+6;
      if(this.circuit('pump',clock)&&this.power.pump&&this.power.tank<6){this.power.progress+=h;while(this.power.progress>=1&&this.power.tank<6){this.power.progress--;this.power.tank=Math.min(6,this.power.tank+.5);}}
      if(this.hours<this.power.coldUntil)for(const slot of this.fridge.slots)if(this.rules.items[slot.id].life){const decay=this.decayBetween(Math.max(0,this.hours-h),this.hours);slot.coldCredit=(slot.coldCredit||0)+decay*.7;}
    }
    event(kind,target,amount=1){const key=kind+':'+target;this.questProgress[key]=(this.questProgress[key]||0)+amount;this.onEvent(kind,target,amount);this.checkQuest();}
    currentQuest(){return this.rules.story[this.questIndex]||null;}
    advance(){const q=this.currentQuest();if(!q)return;this.flags[q.id]=true;this.questIndex++;const next=this.currentQuest();if(next&&['craft','talk','visit','action'].includes(next.kind))this.questProgress[next.kind+':'+next.target]=0;if(q.id==='ending')this.inventory.remove('beacon',1);this.reputation.settlers+=5;this.money+=20;this.message('Задание выполнено: '+q.title);if(q.id==='relay')this.inventory.add('bunker_key',1,{born:this.hours});}
    checkQuest(){const q=this.currentQuest();if(!q)return;const done=q.kind==='item'?this.inventory.count(q.target)>0:q.kind==='delivery'?false:(this.questProgress[q.kind+':'+q.target]||0)>=(q.goal||1);if(done&&(q.id!=='ending'||this.inventory.count('beacon')>0))this.advance();}
    talk(id){const q=this.currentQuest();this.event('talk',id);if(q&&q.kind==='delivery'&&q.target===id){const copy=this.inventory.clone();if(this.consumeUsable(copy,q.needs)){this.inventory.slots=copy.slots;this.reconcileEquipment();this.trust[id]=(this.trust[id]||0)+5;this.advance();return true;}this.message('Нужно принести: '+Object.entries(q.needs).map(([k,n])=>this.rules.items[k].name+' ×'+n).join(', '));return false;}return true;}
    acceptSide(id){const q=this.rules.sideQuests?.find(q=>q.id===id);if(!q||this.side[id])return false;this.side[id]={status:'active',started:this.hours};this.message('Поручение: '+q.title);return true;}
    turnInSide(id,npc){const q=this.rules.sideQuests?.find(q=>q.id===id),progress=this.side[id];if(!q||progress?.status!=='active'||q.npc!==npc)return false;
      if(q.event&&(this.questProgress[q.event]||0)<1){this.message(q.hint);return false;}
      const copy=this.inventory.clone();if(q.needs&&!this.consumeUsable(copy,q.needs,q.hot||[])){this.message('Для поручения: '+Object.entries(q.needs).map(([k,n])=>this.rules.items[k].name+' ×'+n).join(', '));return false;}
      for(const [key,n]of Object.entries(q.reward||{}))if(copy.add(key,n,{born:this.hours})!==n){this.message('Освободите место для награды.');return false;}
      this.inventory.slots=copy.slots;this.inventory.onChange();progress.status='done';progress.finished=this.hours;this.trust[npc]=(this.trust[npc]||0)+10;this.money+=q.money||0;this.reputation.settlers+=3;this.message(q.result);return true;
    }
    consumeUsable(inventory,needs,hotIds=[]){for(const [id,qty]of Object.entries(needs)){let remaining=qty;const slots=inventory.slots.filter(slot=>slot.id===id&&this.freshness(slot)>0&&(!hotIds.includes(id)||this.hours-slot.born<(this.rules.items[id].hotHours||2))).sort((a,b)=>this.freshness(a)-this.freshness(b));for(const slot of slots){const n=Math.min(remaining,slot.qty);slot.qty-=n;remaining-=n;if(!remaining)break;}if(remaining)return false;inventory.slots=inventory.slots.filter(slot=>slot.qty>0);}return true;}
    decayAt(hours){const span=24*14,rates=[1.15,1,.4,1],cycle=span*4,cycles=Math.floor(hours/cycle);let n=cycles*span*rates.reduce((a,b)=>a+b,0),remaining=hours-cycles*cycle;for(const rate of rates){const d=Math.min(span,remaining);n+=d*rate;remaining-=d;if(remaining<=0)break;}return n;}
    decayBetween(a,b){return Math.max(0,this.decayAt(b)-this.decayAt(a));}
    freshness(slot){const def=this.rules.items[slot.id];if(!def.life)return 1;return R.clamp(1-Math.max(0,this.decayBetween(slot.born,this.hours)-(slot.coldCredit||0))*(slot.spice==='salt'?.6:1)/def.life,0,1);}
    use(index){
      const slot=this.inventory.slots[index];if(!slot)return false;const def=this.rules.items[slot.id],v=this.vitals;
      if(def.edible){
        if(slot.id==='water'&&v.water>2.9){this.message('Сейчас пить не хочется.');return false;}
        const spoiled=this.freshness(slot)<=0,rng=R.random(R.hash(this.seed+':eat:'+this.cookCount+++':'+this.hours));
        v.energy=R.clamp(v.energy+(def.kcal||0)*(spoiled?.3:1),0,3000);v.water=R.clamp(v.water+(def.water||0)-(slot.spice==='salt'?.05:0),0,3);
        if((def.risky&&rng()<.65)||spoiled){v.illness=Math.max(v.illness,6);this.message('Пища или вода вызвали недомогание. Нужны отдых и чистая вода.');}
        const hot=def.warm&&this.hours-slot.born<(def.hotHours||2);if(hot)v.body=Math.min(37.1,v.body+.18);
        if(slot.spice==='pepper'&&hot)v.fatigue=Math.max(0,v.fatigue-4);if(slot.spice==='spice_herb')v.fatigue=Math.max(0,v.fatigue-2);
        slot.qty--;if(!slot.qty)this.inventory.slots.splice(index,1);if(['water','dirty_water'].includes(slot.id))this.returnPackaging({bottle:1});if(slot.id==='canned')this.returnPackaging({empty_can:1});if(slot.id==='thermos_tea')this.returnPackaging({thermos:1});this.message('Использовано: '+def.name+(hot?' · горячее':''));return true;
      }
      if(slot.id==='bandage'){if(v.bleed<=0&&v.health>=100)return false;v.bleed=0;v.health=Math.min(100,v.health+12);}
      else if(slot.id==='medicine'){v.illness=0;v.health=Math.min(100,v.health+22);}
      else if(slot.id==='herbal_pack'){v.health=Math.min(100,v.health+5);v.fatigue=Math.max(0,v.fatigue-3);}
      else if(slot.id==='warm_coat'){this.flags.coat=!this.flags.coat;this.message(this.flags.coat?'Куртка надета.':'Куртка снята.');return true;}
      else if(slot.id==='mask'){this.flags.mask=!this.flags.mask;return true;}
      else if(slot.id==='filter'){if(!this.flags.mask){this.message('Сначала наденьте респиратор.');return false;}this.flags.filterHours=12;}
      else if(slot.id==='backpack'){this.inventory.maxMass=30;this.inventory.limit=32;this.flags.backpack=true;this.message('Рюкзак: 32 ячейки, 30 кг.');}
      else return false;
      this.inventory.remove(slot.id,1);return true;
    }
    returnPackaging(items){for(const [id,n]of Object.entries(items)){const accepted=this.inventory.add(id,n,{born:0});if(accepted<n){const stored=this.storage.add(id,n-accepted,{born:0});if(stored<n-accepted){this.flags.packagingPending=this.flags.packagingPending||{};this.flags.packagingPending[id]=(this.flags.packagingPending[id]||0)+n-accepted-stored;}this.message('Возвратная тара помещена в домашний сундук.');}}}
    claimPackaging(){const pending=this.flags.packagingPending||{};for(const [id,n]of Object.entries(pending)){const accepted=this.inventory.add(id,n,{born:0});pending[id]-=accepted;if(!pending[id])delete pending[id];}}
    tick(dt,env={}){
      this.reconcileEquipment();const h=dt/100,v=this.vitals;this.hours+=h;const moving=env.speed||0,running=moving>3,load=this.inventory.weight()/this.inventory.maxMass;
      const temp=this.season().temperature+(env.night?-6:0),heat=Math.max(0,temp-24),cold=Math.max(0,16-temp);
      v.water=Math.max(0,v.water-h*(.075+moving*.035+heat*.008+(v.illness>0?.17:0)));v.energy=Math.max(0,v.energy-h*(78+moving*27+cold*(this.flags.coat?.4:1.8)));
      v.fatigue=R.clamp(v.fatigue+h*(env.rest?-8:.55+(running?1:0)),0,100);const drain=running?(10+load*6)*dt:0,regen=env.aiming?8:19;v.stamina=R.clamp(v.stamina-drain+(running?0:dt*regen)*(v.water<.4?.4:1)*(1-v.fatigue*.006),0,100);
      v.wet=R.clamp(v.wet+(env.rain&&!env.indoors&&!env.sheltered?dt*.006:-dt*.003),0,1);const insulation=this.flags.coat?7:0,target=36.8-Math.max(0,10-temp-insulation)*.065-v.wet*.65+(env.warm?.5:0);v.body+=(target-v.body)*Math.min(1,h*.6);
      v.illness=Math.max(0,v.illness-h);if(v.bleed>0)v.health-=dt*.09*v.bleed;const danger=env.anomaly&&!env.indoors;let exposure=danger?h*8:-h*2;
      if(danger&&this.flags.mask&&this.flags.filterHours>0){this.flags.filterHours=Math.max(0,this.flags.filterHours-h);exposure*=.1;}v.exposure=R.clamp(v.exposure+exposure,0,100);
      if(v.water<.05)v.health-=h*12;if(v.energy<50)v.health-=h*4;if(v.body<35)v.health-=h*(35-v.body)*8;if(v.exposure>75)v.health-=h*8;
      if(v.water>1&&v.energy>800&&v.bleed===0&&v.illness===0&&env.rest)v.health=Math.min(100,v.health+h*5);v.health=R.clamp(v.health,0,100);this.fireHours=Math.max(0,this.fireHours-h);this.checkQuest();
    }
    lightFire(){if(!this.inventory.count('wood')||!this.inventory.count('matches'))return 'Нужны сухие ветки и спички.';this.inventory.remove('wood',1);this.fireHours=Math.min(12,this.fireHours+4);return null;}
    craft(id,station,clock,spice='',location=null){
      if(this.job)return 'Сначала заберите результат текущей работы.';const r=this.rules.recipes.find(r=>r.id===id);if(!r)return 'Нет рецепта.';
      if(r.station==='bench'&&station!=='bench')return 'Подойдите к верстаку.';if(r.station==='heat'&&!['fire','stove'].includes(station))return 'Нужны костёр или плита.';
      if(r.station==='heat'&&station==='stove'&&!this.circuit('kitchen',clock))return 'Электричество будет с 20:00 до 06:00. В щитке должна быть выбрана кухня.';
      if(r.station==='heat'&&station==='fire'&&this.fireHours<=0)return 'Разожгите костёр.';if(r.tools.some(k=>!this.inventory.count(k)))return 'Нужен инструмент: '+r.tools.map(k=>this.rules.items[k].name).join(', ');
      if(id==='fill_thermos'){const hotTea=this.inventory.slots.find(slot=>slot.id==='tea'&&this.freshness(slot)>0&&this.hours-slot.born<2);if(!hotTea)return 'Для термоса нужен недавно заваренный горячий чай.';}
      const needs={...r.needs};if(spice&&r.station==='heat'&&Object.keys(r.output).some(k=>this.rules.items[k].kcal>0)){if(!['salt','pepper','spice_herb'].includes(spice))return 'Неверная приправа.';needs[spice]=(needs[spice]||0)+1;}else spice='';
      let ingredientBorn=null;const copy=this.inventory.clone();for(const [key,n]of Object.entries(needs)){let remaining=n;const batches=copy.slots.filter(s=>s.id===key&&(id==='compost'||this.freshness(s)>0)&&(id!=='fill_thermos'||key!=='tea'||this.hours-s.born<2)).sort((a,b)=>this.freshness(a)-this.freshness(b));for(const slot of batches){const take=Math.min(remaining,slot.qty);if(id==='fill_thermos'&&key==='tea'&&take>0)ingredientBorn=slot.born;slot.qty-=take;remaining-=take;if(!remaining)break;}if(remaining)return 'Не хватает пригодных ингредиентов: '+this.rules.items[key].name;copy.slots=copy.slots.filter(s=>s.qty>0);}
      const bottles=Math.max(0,(needs.water||0)+(needs.dirty_water||0)-(r.output.water||0)-(r.output.dirty_water||0));if(bottles&&copy.add('bottle',bottles,{born:0})!==bottles)return 'Нужно место для пустой тары.';
      const drinkBorn=ingredientBorn;this.inventory.slots=copy.slots;this.inventory.onChange();this.job={drinkBorn,id,remaining:r.seconds,station,spice,needs,ready:false,location};return null;
    }
    tickJob(dt,station,clock,location=null,endHours=this.hours){
      const job=this.job;if(!job)return;const r=this.rules.recipes.find(r=>r.id===job.id);if(!r)return;
      if(!job.ready){if(r.station==='heat'&&((job.station==='stove'&&!this.circuit('kitchen',clock))||(job.station==='fire'&&this.fireHours<=0)))return;
        const availableDt=job.station==='fire'?Math.min(dt,this.fireHours*100):dt;const consumed=Math.min(job.remaining,availableDt);job.remaining-=consumed;if(job.remaining>1e-6)return;job.remaining=0;job.ready=true;job.finishedAt=Math.max(0,endHours-(availableDt-consumed)/100);}
      if(job.station!=='hand'&&(station!==job.station||job.location&&job.location!==location))return;
      const copy=this.inventory.clone();
      for(const [id,n]of Object.entries(r.output))if(copy.add(id,n,{born:job.drinkBorn??job.finishedAt,spice:job.spice,coldCredit:0})!==n)return;
      this.inventory.slots=copy.slots;this.inventory.onChange();this.job=null;this.message('Готово: '+r.name);this.event('craft',r.id);for(const id of Object.keys(r.output))this.event('craft',id);
    }
    household(house,entrance,number){const seed=R.hash(house+':'+entrance+':'+number),types=['pensioner','mechanic','family','medic','fisher'];return {type:types[seed%types.length],state:['abandoned','searched','abandoned','occupied'][seed%4],seed};}
    container(id,table){
      let data=this.containers[id];const interval=table==='bunker'?168:72;
      if(!data||this.hours-data.created>=interval&&!id.startsWith('corpse:')&&!id.startsWith('death_')&&!id.startsWith('drop_')){
        const random=R.random(R.hash(this.seed+':'+id+':'+Math.floor(this.hours/interval))),pool=this.rules.loot[table]||this.rules.loot.camp,inventory=new R.Inventory(this.rules,32,100),total=pool.reduce((s,v)=>s+v[1],0),rolls=2+Math.floor(random()*3);
        for(let i=0;i<rolls;i++){let roll=random()*total,choice=pool[0];for(const v of pool){roll-=v[1];if(roll<=0){choice=v;break;}}inventory.add(choice[0],choice[2]+Math.floor(random()*(choice[3]-choice[2]+1)),{born:this.hours});}
        if(table==='security'){inventory.add('pistol',1,{born:0});inventory.add('ammo9',12,{born:0});}
        data=this.containers[id]={created:this.hours,slots:inventory.slots,table};
      }
      const inventory=new R.Inventory(this.rules,100,1000);inventory.slots=data.slots;if(id==='workshop_crate'&&!this.flags.relayKitTaken){for(const [key,n]of Object.entries({electronics:2,wire:2,scrap:1,tools:1})){const missing=n-inventory.count(key);if(missing>0)inventory.add(key,missing,{born:0});}this.flags.relayKitTaken=true;}return inventory;
    }
    cropAction(id){
      let c=this.crops[id];if(!this.season().crops)return 'Зимой открытые грядки не растут.';
      if(!c){if(!this.inventory.consume({seed:1,water:1}))return 'Для посева нужны семена и вода.';this.returnPackaging({bottle:1});this.crops[id]={growth:0,water:36,fertilized:false};return 'Посажено. Урожай через 72 игровых часа с поливом.';}
      if(c.growth>=72){const n=c.fertilized?5:3,copy=this.inventory.clone();if(copy.add('vegetable',n,{born:this.hours})!==n||copy.add('seed',1,{born:0})!==1)return 'Освободите место для урожая.';this.inventory.slots=copy.slots;delete this.crops[id];return 'Урожай собран.';}
      if(this.inventory.count('compost')&&!c.fertilized){this.inventory.remove('compost',1);c.fertilized=true;return 'Внесён компост.';}
      if(c.water>60)return 'Грядка ещё влажная.';if(this.inventory.remove('water',1)){c.water=Math.min(72,c.water+36);this.returnPackaging({bottle:1});return 'Грядка полита.';}return 'Нужна чистая вода для полива.';
    }
    tickCrops(dt,rain){for(const c of Object.values(this.crops)){const h=dt/100;if(rain)c.water=Math.min(72,c.water+h*2);if(this.season().crops&&c.water>0){const growth=Math.min(h,c.water);c.growth=Math.min(72,c.growth+growth);c.water=Math.max(0,c.water-growth);}}}
    snapshot(){return JSON.parse(JSON.stringify({version:4,seed:this.seed,hours:this.hours,inventory:this.inventory.slots,storage:this.storage.slots,fridge:this.fridge.slots,vitals:this.vitals,money:this.money,reputation:this.reputation,flags:this.flags,questIndex:this.questIndex,questProgress:this.questProgress,log:this.log,containers:this.containers,crops:this.crops,job:this.job,fireHours:this.fireHours,cookCount:this.cookCount,deaths:this.deaths,stats:this.stats,power:this.power,side:this.side,trust:this.trust,elevators:this.elevators}));}
    restore(data){
      if(!data||![3,4].includes(data.version)||!Number.isFinite(data.hours)||data.hours<0||data.hours>1000000||!Number.isInteger(data.seed))throw new Error('Неподдерживаемое сохранение.');
      const fresh=new R.SurvivalState(this.rules,data.seed);fresh.flags=data.flags&&typeof data.flags==='object'?JSON.parse(JSON.stringify(data.flags)):{};fresh.inventory.limit=fresh.flags.backpack?32:24;fresh.inventory.maxMass=fresh.flags.backpack?30:22;fresh.inventory.restore(data.inventory);fresh.storage.restore(data.storage);fresh.fridge.restore(data.fridge||[]);
      for(const [key,value]of Object.entries(fresh.vitals)){if(!Number.isFinite(data.vitals?.[key]))throw new Error('Повреждены показатели персонажа.');fresh.vitals[key]=R.clamp(data.vitals[key],0,key==='energy'?3000:key==='water'?3:key==='body'?45:100);}
      for(const key of ['hours','money','questIndex','fireHours','cookCount','deaths'])if(!Number.isFinite(data[key])||data[key]<0)throw new Error('Повреждены данные мира.');if(data.questIndex>this.rules.story.length||!Number.isInteger(data.questIndex))throw new Error('Неверный этап сюжета.');
      if(!data.containers||Object.keys(data.containers).length>5000||!data.crops||Object.keys(data.crops).length>100)throw new Error('Повреждены контейнеры.');
      for(const box of Object.values(data.containers)){if(!Number.isFinite(box.created)||!Array.isArray(box.slots))throw new Error('Повреждён контейнер.');const inv=new R.Inventory(this.rules,100,1000);inv.restore(box.slots);}
      for(const c of Object.values(data.crops))if(!Number.isFinite(c.growth)||!Number.isFinite(c.water)||c.growth<0||c.growth>72||c.water<0||c.water>72)throw new Error('Повреждены грядки.');
      if(data.job&&(!this.rules.recipes.some(r=>r.id===data.job.id)||!Number.isFinite(data.job.remaining)||data.job.remaining<0||data.job.remaining>1000))throw new Error('Неверная очередь крафта.');
      if(data.power){if(!['kitchen','pump','lights'].includes(data.power.selected)||![1,2].includes(data.power.capacity)||!Number.isFinite(data.power.tank)||data.power.tank<0||data.power.tank>6||!Number.isFinite(data.power.progress)||data.power.progress<0||data.power.progress>1||!Number.isFinite(data.power.coldUntil))throw new Error('Повреждена электросеть.');fresh.power={...fresh.power,...data.power};}
      const listeners={onMessage:this.onMessage,onEvent:this.onEvent};Object.assign(this,fresh);for(const key of ['seed','hours','money','reputation','flags','questIndex','questProgress','log','containers','crops','job','fireHours','cookCount','deaths','stats','side','trust','elevators'])if(data[key]!==undefined)this[key]=JSON.parse(JSON.stringify(data[key]));Object.assign(this,listeners);this.vitals=fresh.vitals;this.inventory=fresh.inventory;this.storage=fresh.storage;this.fridge=fresh.fridge;this.power=fresh.power;this.inventory.onChange=()=>this.reconcileEquipment();this.reconcileEquipment();
    }
  };
})(window.RUBEZH=window.RUBEZH||{});
