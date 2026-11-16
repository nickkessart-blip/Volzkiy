(function(R){
  'use strict';
  R.GameManager=class GameManager{
    constructor(app){
      this.app=app;app.game=this;this.state=new R.SurvivalState(window.RUBEZH_RULES);this.active=false;this.paused=true;this.panel=null;this.menu=true;this.corpses=[];this.navigation=null;this.hitMarker=0;this.autosave=0;this.messageText='';this.messageTime=0;this.settings={quality:'low',grass:true,toon:true,master:.7,music:.12};this.styled=new WeakSet();this.lastSeason='';const terrain=app.world.terrain.material;terrain.onBeforeCompile=shader=>{shader.uniforms.uSnow={value:this.active&&this.state.season().id==='winter'?1:0};shader.fragmentShader='uniform float uSnow;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.77,.82,.80), uSnow * .94);');this.snowShader=shader;};
      this.saveManager=new R.SaveManager();this.world=new R.SurvivalWorld(app);app.actors=new R.ActorManager(app);this.vehicle=new R.Vehicle(app);this.combat=new R.Combat(app);this.fx=new R.GameAudio(app);this.bindState();
      app.controls.onInteract=()=>this.interact();app.controls.driverHandler=(dt,motion)=>{if(!this.active||!this.vehicle.driving)return false;if(!this.paused&&app.input.take('KeyE'))this.vehicle.exit();if(this.vehicle.driving)this.vehicle.camera(dt,motion);return this.vehicle.driving;};
      app.controls.canSprint=()=>!this.active||this.state.vitals.stamina>5&&this.state.vitals.water>.15;app.controls.speedFactor=()=>!this.active?1:(this.combat.dodgeTime>0?2.5:this.combat.aiming?.62:1)*(this.state.vitals.energy<200?.68:1)*(this.state.vitals.fatigue>80?.75:1);app.controls.blockedByGame=()=>this.active&&(this.paused||Boolean(this.panel));
      this.ui=new R.GameUI(app);this.bindKeys();
    }
    bindState(){this.state.onMessage=text=>this.notice(text);this.world.state=this.state;}
    async ready(){await this.saveManager.open();try{const data=await this.saveManager.read();this.saved=Boolean(data);}catch(error){this.notice(error.message);this.saved=false;}this.ui.continueButton.disabled=!this.saved;}
    notice(text){this.messageText=text;this.messageTime=5;if(this.ui)this.ui.toast(text);}
    newGame(){
      this.state=new R.SurvivalState(window.RUBEZH_RULES,Math.floor(Math.random()*4294967295));this.bindState();this.corpses=[];this.app.actors.dead={};this.app.actors.reset();this.combat.rounds={pistol:0,rifle:0};this.combat.condition={crowbar:100,pistol:100,rifle:100};this.combat.setWeapon('crowbar');this.app.weather.clock=16.5;this.app.engine.setTime(16.5);this.app.weather.autoTime=true;this.app.weather.autoWeather=true;this.vehicle.fuel=5;this.vehicle.health=75;this.vehicle.driving=false;this.vehicle.speed=0;this.vehicle.heading=0;this.vehicle.model.rotation.y=0;const workshop=this.world.pois.find(p=>p.id==='workshop').position;this.vehicle.position.copy(this.world.safe(workshop.x+7,workshop.z+5));this.vehicle.trunk=new R.Inventory(this.state.rules,40,100);this.vehicle.trunk.add('fuel',2,{born:0});this.navigation=null;
      this.enterHome();this.activate();this.state.message('Бабушка ждёт в квартире. Снаружи гудит странный туман.');
    }
    enterHome(){
      const a=this.app,e=this.world.homeEntry;a.controls.atEntrance(e,true);const door=a.interiors.doors.find(d=>d.type==='apartment'&&d.number===1);a.controls.setPosition(...door.position.toArray());a.interiors.enterApartment(door,a.controls);a.controls.setPosition(-1.6,0,a.interiors.rooms[0].z);a.controls.yaw=0;a.controls.pitch=.13;
    }
    activate(){this.active=true;this.menu=false;this.panel=null;this.paused=false;document.body.classList.add('survival-mode');document.body.classList.remove('atlas-mode');this.app.input.combatMode=true;this.app.ui.toggleSidebar(true);this.ui.close();this.app.ui.updateMode();this.applySettings();this.ui.update(0);}
    atlas(){if(this.active)this.save(false);this.active=false;this.paused=true;this.menu=false;this.panel=null;this.app.input.combatMode=false;this.ui.close();this.app.actors.root.visible=false;this.world.root.visible=false;this.world.bagsRoot.visible=false;this.combat.weaponRoot.visible=false;this.vehicle.model.visible=false;document.body.classList.remove('survival-mode');document.body.classList.add('atlas-mode');if(this.app.interiors.context)this.app.interiors.exit(this.app.controls);this.app.controls.home();this.app.ui.toggleSidebar(false);this.fx.pause();}
    pause(){if(!this.active){this.menu=true;this.ui.showMenu();return;}if(this.panel){this.closePanel();return;}this.menu=!this.menu;this.paused=this.menu;this.app.input.pressed.clear();this.app.input.keys.clear();if(this.menu){this.app.input.keys.clear();this.app.input.mouseLeft=false;this.app.input.mouseRight=false;this.fx.pause();this.app.sound.pause();this.ui.showMenu();}else this.ui.close();}
    openPanel(kind,context=null){this.panel={kind,context};this.paused=true;this.app.input.keys.clear();this.app.input.mouseLeft=false;this.app.input.mouseRight=false;this.app.input.touchAim=false;this.app.controls.touchMove.set(0,0);this.ui.showPanel();}
    closePanel(){this.panel=null;this.paused=this.menu;this.app.input.pressed.clear();this.ui.close();}
    bindKeys(){
      window.addEventListener('keydown',e=>{if(e.code==='F5'&&this.active){e.preventDefault();if(!e.repeat)this.save();return;}if(e.target.matches('input,select,textarea')||e.repeat)return;
        if(e.code==='Escape'){e.preventDefault();this.pause();return;}if(!this.active||this.menu)return;
        const tabs={KeyI:'inventory',Tab:'inventory',KeyC:'craft',KeyJ:'journal',KeyM:'map'};
        if(tabs[e.code]){e.preventDefault();if(this.panel?.kind===tabs[e.code])this.closePanel();else this.openPanel(tabs[e.code]);return;}
        if(this.paused)return;if(e.code==='KeyR')this.combat.reload();if(e.code==='Space')this.combat.dodge();
        if(/^Digit[1-4]$/.test(e.code))this.combat.setWeapon(['crowbar','pistol','rifle','fists'][Number(e.code.slice(-1))-1]);
      });
    }
    interactionVisible(position){
      const I=this.app.interiors,p=this.app.player.position;if(!I.context)return this.app.actors.lineOfSight(p.clone().add(new THREE.Vector3(0,1.15,0)),position.clone().add(new THREE.Vector3(0,1,0)));
      const a=p.clone().add(new THREE.Vector3(0,1.1,0)),b=position.clone().add(new THREE.Vector3(0,1,0)),dir=b.clone().sub(a),length=dir.length();if(length<.1)return true;const ray=new THREE.Ray(a,dir.normalize());
      for(const c of I.colliders){const box=new THREE.Box3(new THREE.Vector3(c.minX,c.minY,c.minZ),new THREE.Vector3(c.maxX,c.maxY,c.maxZ)),point=ray.intersectBox(box,new THREE.Vector3());if(point&&point.distanceTo(a)<length-.32)return false;}return true;
    }
    nearbyNode(){
      const p=this.app.player.position,key=this.world.contextKey(),a=this.world.nearest();let best=a,d=a?p.distanceTo(a.position):2.2;
      for(const corpse of this.corpses){if(corpse.context!==key||!this.state.containers[corpse.id]?.slots.length)continue;const n=p.distanceTo(corpse.position);if(n<d&&this.interactionVisible(corpse.position)){best=corpse;d=n;}}
      if(!this.app.interiors.context&&p.distanceTo(this.vehicle.position)<Math.min(3,d))best={id:'vehicle',name:'Машина · сесть / багажник',type:'vehicle',position:this.vehicle.position};return best;
    }
    interactionTarget(){
      if(this.vehicle.driving)return {node:{type:'vehicleExit',name:'Выйти из машины'},label:'Выйти из машины'};
      const node=this.nearbyNode(),door=this.app.interiors.nearest(this.app.controls),p=this.app.player.position;
      const dp=door&&(door.position||door.entry?.position),doorDistance=dp?p.distanceTo(dp):Infinity,nodeDistance=node?p.distanceTo(node.position):Infinity;
      if(door&&doorDistance<nodeDistance)return {door,label:door.name||({entrance:'Войти в подъезд',apartment:'Войти в квартиру '+door.number,landing:'В подъезд',exit:'На улицу',publicExit:'На улицу',elevator:'Лифт'})[door.type]||'Дверь'};
      return node?{node,label:node.name}:door?{door,label:'Дверь'}:null;
    }
    stationNode(){const nodes=this.app.interiors.context?this.world.indoorNodes():this.world.nodes,p=this.app.player.position;return nodes.filter(n=>['bench','fire','stove'].includes(n.type)&&n.position.distanceTo(p)<2.2&&this.interactionVisible(n.position)).sort((a,b)=>a.position.distanceTo(p)-b.position.distanceTo(p))[0]||null;}
    station(){return this.stationNode()?.type||'hand';}
    stationLocation(){return this.stationNode()?.id||null;}
    interact(){
      if(!this.active)return this.app.interiors.interact(this.app.controls);if(this.paused)return;
      if(this.vehicle.driving){this.vehicle.exit();return;}const target=this.interactionTarget(),node=target?.node,door=target?.door,p=this.app.player.position;
      if(door){this.app.interiors.interact(this.app.controls);return;}
      if(!node){if(door)this.app.interiors.interact(this.app.controls);return;}
      if(node.type==='public'){
        if(node.id==='bunker'&&!this.state.inventory.count('bunker_key')){this.notice('Убежище заперто. Ключ у механика.');return;}this.world.publicRoom(node.poi,this.app.controls);return;
      }
      if(['loot','corpse'].includes(node.type)){
        if(node.animal&&!this.state.inventory.count('knife')){this.notice('Для разделки добычи нужен нож.');return;}
        if(node.household&&node.occupied&&!this.state.flags['permission:'+node.id]){this.openPanel('ownership',node);return;}
        const existing=this.state.containers[node.id];let inv;if(node.type==='corpse'&&existing){inv=new R.Inventory(this.state.rules,100,1000);inv.slots=existing.slots;}else inv=this.state.container(node.id,node.table);
        if(node.household&&!existing){const extra=this.state.rules.householdLoot?.[node.household]?.[node.table];if(extra)inv.add(extra[0],extra[1],{born:this.state.hours});if(node.searched)inv.slots.splice(1);}
        this.state.stats.looted++;this.openPanel('loot',{node,inventory:inv});return;
      }
      if(node.type==='storage'||node.type==='fridge'){this.openPanel('loot',{node,inventory:node.type==='fridge'?this.state.fridge:this.state.storage});return;}
      if(node.type==='power'){this.openPanel('power',node);return;}
      if(node.type==='pump'){this.openPanel('pump',node);return;}
      if(node.type==='beacon'){this.openPanel('beacon',node);return;}
      if(node.type==='storyItem'){if(node.night&&!this.state.powered(this.app.engine.hour)){this.notice('Сигнал можно разобрать только после 20:00.');return;}if(!this.state.flags['found:'+node.item]){if(this.state.inventory.add(node.item,1,{born:0})!==1){this.notice('Освободите ячейку для находки.');return;}this.state.flags['found:'+node.item]=true;this.state.message(node.note);}else this.notice(node.note);return;}
      if(node.type==='npc'){this.state.talk(node.npc);this.openPanel('dialog',node);return;}
      if(['fire','bench','stove'].includes(node.type)){this.openPanel('craft',node);return;}
      if(node.type==='vehicle'){this.openPanel('vehicle',node);return;}
      if(node.type==='gather'){
        const last=this.state.flags['gather:'+node.id]??-100;if(this.state.hours-last<24){this.notice('Здесь пока ничего не восстановилось.');return;}
        if(node.resource==='berries'&&!this.state.season().berries){this.notice('Сейчас не сезон ягод.');return;}const gatherCopy=this.state.inventory.clone();if(gatherCopy.add(node.resource,2,{born:this.state.hours})!==2){this.notice('В рюкзаке мало места.');return;}this.state.inventory.slots=gatherCopy.slots;this.state.flags['gather:'+node.id]=this.state.hours;this.notice('Собрано: '+this.state.rules.items[node.resource].name+' ×2');this.app.actors.noise(p,5);return;
      }
      if(node.type==='water'){if(!this.state.inventory.count('bottle')){this.notice('Нужна пустая бутылка.');return;}const copy=this.state.inventory.clone();copy.remove('bottle',1);if(copy.add('dirty_water',1,{born:this.state.hours})!==1){this.notice('В рюкзаке мало места.');return;}this.state.inventory.slots=copy.slots;this.notice('Набрана сырая вода. Перед питьём её лучше вскипятить.');return;}
      if(node.type==='crop'){this.notice(this.state.cropAction(node.id));return;}
      if(node.type==='rest'){this.rest();return;}
      if(node.type==='journal'){if(!this.state.flags.library_note){if(this.state.inventory.add('library_note',1,{born:this.state.hours})!==1){this.notice('Нужно место в рюкзаке.');return;}this.state.flags.library_note=true;}this.state.checkQuest();this.notice('Журнал: «Мельницы стоят днём. В 20:00 сеть оживает. Дежурное реле хранится в убежище».');return;}
      if(node.type==='protocol'){if(!this.state.flags.beaconTaken){if(this.state.inventory.add('beacon',1,{born:this.state.hours})!==1){this.notice('Освободите место для радиомаяка.');return;}this.state.flags.beaconTaken=true;}this.state.event('visit','bunker');this.notice('Протокол: доставить маяк на вертолётную площадку после включения ночной сети.');return;}
    }
    rest(){
      if(this.state.vitals.bleed>0){this.notice('Сначала перевяжите рану.');return;}const p=this.app.player.position;if(this.app.actors.actors.some(a=>a.health>0&&a.kind==='zombie'&&a.root.position.distanceTo(p)<18)){this.notice('Слишком опасно спать рядом с заражёнными.');return;}
      const station=this.station(),location=this.stationLocation(),dt=400/240;let elapsed=0;
      for(let i=0;i<240;i++){const clock=(this.app.weather.clock+elapsed/100)%24;this.state.tickJob(dt,station,clock,location,this.state.hours+dt/100);this.state.tick(dt,{indoors:true,rest:true,night:this.state.powered(clock)});this.state.tickPower(dt,clock);this.state.tickCrops(dt,false);elapsed+=dt;if(this.state.vitals.health<=0)break;}
      this.app.weather.clock=(this.app.weather.clock+elapsed/100)%24;this.app.weather.elapsed+=elapsed;this.app.engine.setTime(this.app.weather.clock);if(this.state.vitals.health<=0)this.die();else this.notice('Вы отдохнули. Готовка, холод, еда, вода и грядки учли прошедшее время. Готовое блюдо заберите у станции.');
    }
    installBeacon(){const s=this.state;if(this.app.interiors.context||this.app.player.position.distanceTo(this.world.nodes.find(n=>n.id==='beacon_console').position)>2.3){this.notice('Подойдите к стойке на вертолётной площадке.');return false;}if(s.currentQuest()?.id!=='ending'){this.notice(s.flags.ending?'Радиосвязь установлена. Выжившие ждут помощи.':'Сначала найдите аварийный протокол.');return false;}if(!s.powered(this.app.engine.hour)){this.notice('Передатчик оживёт после 20:00.');return false;}if(!s.inventory.count('beacon')){this.notice('Нужен радиомаяк из убежища.');return false;}
      s.flags.beaconInstalled=true;s.event('action','beacon');s.message('РАДИО 04: «Утёс, слышим вас. Туман удерживает заражение. Оставайтесь в посёлке. Назначьте приоритет сети, помогите людям. Следующий сеанс завтра после двадцати».' );this.openPanel('radio');return true;
    }
    npcText(id){const s=this.state;if(id==='grandma')return s.flags.ending?'Ты вернулся. Они ответили? Тогда завтра снова за водой. Я здесь останусь с тобой.':s.flags.hot_tea?'Чай помог согреться. В библиотеке должны быть записи энергетика. И ещё в «Зарнице» осталась знакомая кассета.':s.flags.supply?'Припасы на месте. После двадцати включи кухню в щитке, а днём можно пользоваться костром.':'Я ждала тебя к ужину. Туман не выпускает из посёлка. Принеси воды и консервов — из магазина или соседних квартир.';
      if(id==='mechanic')return s.flags.relay?'Ключ у тебя. В убежище ищи протокол и маяк. А новый аккумулятор поможет нам тише заводить машину.':'Для реле я отложил детали в ящике слева от верстака. Инструмент останется у тебя. Принесёшь реле — получишь ключ.';
      if(id==='caretaker')return s.power.pump?'Фильтр стоит. Запитай насос в щитке и забирай воду из накопителя. Днём он остановится.':'Насос забит. Нужны фильтр и провод. Пожарный инструмент позволит расчистить резервный вентиль.';
      return s.side.slope_help?.status==='done'?'Запись со склона внесена в журнал. Прогноз проверяй перед дальней дорогой.':'Ночью с того берега мигает старый сигнал. У края настила осталась записка, её видно после включения сети.';
    }
    damage(amount,source){if(this.combat.dodgeTime>.15||this.paused||this.state.vitals.health<=0)return;this.state.vitals.health=Math.max(0,this.state.vitals.health-amount);if(source&&source.rng()<.18)this.state.vitals.bleed=Math.min(3,this.state.vitals.bleed+1);this.ui.damageTime=.3;}
    die(){
      const s=this.state,I=this.app.interiors,atHome=I.context?.kind==='apartment'&&I.context.entry.building.housing.number===4&&I.context.number===1;
      if(!atHome){const id='death_'+s.deaths,slots=JSON.parse(JSON.stringify(s.inventory.slots));s.containers[id]={created:s.hours,table:'corpse',slots};this.corpses.push({id,type:'corpse',name:'Ваши вещи',position:this.app.player.position.clone(),context:this.world.contextKey(),table:'corpse'});s.inventory.slots=[];s.reconcileEquipment();this.combat.rounds={pistol:0,rifle:0};}
      if(this.vehicle.driving){this.vehicle.driving=false;this.vehicle.speed=0;}s.deaths++;s.vitals={health:100,water:1.4,energy:1300,stamina:100,fatigue:10,body:36.8,wet:0,illness:0,bleed:0,exposure:0};this.enterHome();this.app.actors.reset();this.combat.setWeapon(s.inventory.count('crowbar')?'crowbar':'fists');if(!atHome)this.navigation={id:'last_death',name:'Оставленные вещи',position:(this.corpses[this.corpses.length-1].context==='outdoor'?this.corpses[this.corpses.length-1].position:this.app.interiors.outdoor?.position||this.world.homeEntry.position).clone(),context:this.corpses[this.corpses.length-1].context};s.message(atHome?'Вы очнулись дома. Вещи на месте.':'Вы очнулись у бабушки. Вещи остались на месте гибели.');this.save(false);
    }
    takeAll(){const inv=this.panel?.context?.inventory;if(!inv)return;for(let i=inv.slots.length-1;i>=0;i--)inv.transferTo(this.state.inventory,i,inv.slots[i].qty);this.state.checkQuest();this.ui.showPanel();}
    buy(id){
      const trader=this.trader(),def=this.state.rules.items[id];if(this.state.reputation.settlers<0){this.notice('Поселенцы вам не доверяют.');return;}if(!def||!trader.stock[id])return;const price=Math.ceil(def.value*(1.25-Math.min(.2,this.state.reputation.settlers*.002)));if(this.state.money<price){this.notice('Недостаточно талонов.');return;}if(this.state.inventory.add(id,1,{born:this.state.hours})!==1){this.notice('Освободите рюкзак.');return;}this.state.money-=price;trader.budget+=price;trader.stock[id]--;this.ui.showPanel();
    }
    sell(index){if(this.state.reputation.settlers<0){this.notice('Поселенцы вам не доверяют.');return;}const slot=this.state.inventory.slots[index];if(!slot||this.state.rules.items[slot.id].category==='quest')return;const trader=this.trader(),price=Math.floor(this.state.rules.items[slot.id].value*.45*(this.state.freshness(slot)>0?1:.1));if(trader.budget<price){this.notice('У торговца закончились талоны.');return;}trader.budget-=price;trader.stock[slot.id]=(trader.stock[slot.id]||0)+1;this.state.money+=price;slot.qty--;if(!slot.qty)this.state.inventory.slots.splice(index,1);this.state.reconcileEquipment();this.ui.showPanel();}
    trader(){const day=Math.floor(this.state.hours/24);if(!this.state.flags.trader||this.state.flags.trader.day!==day)this.state.flags.trader={day,budget:250,stock:{water:5,canned:4,knife:2,potato:4,grain:5,ammo9:20,fuel:10,tools:1,bandage:4,filter:2,tape:5,matches:3,tea_leaf:3,wire:4,electronics:2}};return this.state.flags.trader;}
    snapshot(){
      const a=this.app,c=a.interiors.context,trip=a.interiors.elevatorRide,savedPosition=trip?[0,trip.from*2.8,-4.25]:a.player.position.toArray();return {state:this.state.snapshot(),clock:a.weather.clock,weather:a.weather.kind,settings:this.settings,location:{position:savedPosition,yaw:a.controls.yaw,pitch:a.controls.pitch,context:c?{kind:c.kind,id:c.id,house:c.entry?.building.housing.number,entrance:c.entry?.index,number:c.number,floor:c.floor}:null},combat:this.combat.snapshot(),vehicle:this.vehicle.snapshot(),dead:this.app.actors.dead,corpses:this.corpses.map(c=>({...c,position:c.position.toArray()})),navigation:this.navigation?.id,navigationPoint:this.navigation?{name:this.navigation.name,position:this.navigation.position.toArray(),context:this.navigation.context}:null};
    }
    async save(announce=true){if(!this.active)return false;try{const ok=await this.saveManager.write(this.snapshot());if(ok){this.saved=true;if(announce)this.notice('Игра сохранена.');}return ok;}catch(error){this.notice('Не удалось сохранить в браузере. Экспортируйте JSON через меню.');return false;}}
    loadData(data){
      if(!data?.state||!Number.isFinite(data.clock)||data.clock<0||data.clock>=24||!Array.isArray(data.location?.position)||data.location.position.length!==3||data.location.position.some(v=>!Number.isFinite(v))||Math.abs(data.location.position[0])>10000||Math.abs(data.location.position[2])>10000||!Number.isFinite(data.location.yaw)||!Number.isFinite(data.location.pitch))throw new Error('Повреждено положение персонажа.');
      const candidate=new R.SurvivalState(window.RUBEZH_RULES);candidate.restore(data.state);const corpseData=data.corpses||[];if(!Array.isArray(corpseData)||corpseData.length>1000||corpseData.some(c=>!Array.isArray(c.position)||c.position.length!==3||c.position.some(v=>!Number.isFinite(v))))throw new Error('Повреждены данные оставленных вещей.');
      const location=data.location.context;
      if(location){if(!['apartment','stairwell','public'].includes(location.kind))throw new Error('Неизвестный тип интерьера.');if(location.kind==='public'){if(!this.world.pois.some(p=>p.id===location.id&&p.type==='public'))throw new Error('Неизвестный интерьер.');}else{const entry=this.app.details.entrances.find(e=>e.building.housing.number===location.house&&e.index===location.entrance);if(!entry||!Number.isInteger(location.floor)||location.floor<0||location.floor>=entry.building.housing.floors)throw new Error('Неизвестный подъезд или этаж.');if(location.kind==='apartment'&&!this.app.interiors.units(entry,location.floor).includes(location.number))throw new Error('Неизвестная квартира.');}}
      const vehicle=data.vehicle;if(!vehicle||!Array.isArray(vehicle.position)||vehicle.position.length!==3||vehicle.position.some(v=>!Number.isFinite(v)||Math.abs(v)>10000)||!Number.isFinite(vehicle.heading)||!Number.isFinite(vehicle.fuel)||vehicle.fuel<0||vehicle.fuel>35||!Number.isFinite(vehicle.health)||vehicle.health<0||vehicle.health>100)throw new Error('Повреждены данные транспорта.');const trunkCheck=new R.Inventory(candidate.rules,40,100);trunkCheck.restore(vehicle.trunk);
      const combat=data.combat;if(!combat||!['fists','crowbar','pistol','rifle'].includes(combat.equipped))throw new Error('Неизвестное оружие.');for(const id of ['pistol','rifle'])if(!Number.isInteger(combat.rounds?.[id])||combat.rounds[id]<0||combat.rounds[id]>candidate.rules.weapons[id].mag)throw new Error('Повреждены магазины.');for(const id of ['crowbar','pistol','rifle'])if(!Number.isFinite(combat.condition?.[id])||combat.condition[id]<0||combat.condition[id]>100)throw new Error('Повреждено состояние оружия.');
      this.state=candidate;this.bindState();this.settings={...this.settings,...data.settings};this.vehicle.restore(data.vehicle);this.combat.restore(data.combat);this.corpses=corpseData.map(c=>({...c,position:new THREE.Vector3().fromArray(c.position)}));this.app.actors.dead=data.dead||{};this.app.actors.reset();
      this.enterHome();const c=data.location.context;
      if(!c)this.app.interiors.exit(this.app.controls);
      else if(c.kind==='public'){const poi=this.world.pois.find(p=>p.id===c.id&&p.type==='public');if(!poi)throw new Error('Неизвестный интерьер.');this.world.publicRoom(poi,this.app.controls);}
      else {const entry=this.app.details.entrances.find(e=>e.building.housing.number===c.house&&e.index===c.entrance);if(!entry)throw new Error('Неизвестный подъезд.');this.app.controls.atEntrance(entry,true);if(c.kind==='apartment'){const d=this.app.interiors.doors.find(d=>d.number===c.number);if(!d)throw new Error('Неизвестная квартира.');this.app.controls.setPosition(...d.position.toArray());this.app.interiors.enterApartment(d,this.app.controls);}}
      let loadPosition=data.location.position;if(c&&data.state.version===3){loadPosition=c.kind==='stairwell'?[-3.6,c.floor*2.8,3.6]:[0,0,this.app.interiors.depth/2-1.5];}this.app.controls.setPosition(...loadPosition);if(c&&!this.app.interiors.walkable(...[loadPosition[0],loadPosition[2],loadPosition[1]])){for(let radius=.25;radius<8;radius+=.25){let found=false;for(let i=0;i<24;i++){const angle=i*Math.PI/12,x=loadPosition[0]+Math.cos(angle)*radius,z=loadPosition[2]+Math.sin(angle)*radius;if(this.app.interiors.walkable(x,z,loadPosition[1])){this.app.controls.setPosition(x,loadPosition[1],z);found=true;break;}}if(found)break;}}if(!c&&this.app.player.position.distanceTo(this.vehicle.position)<1.5){const exit=this.world.safe(this.vehicle.position.x+2.4,this.vehicle.position.z);this.app.controls.setPosition(...exit.toArray());}this.app.controls.yaw=data.location.yaw;this.app.controls.pitch=R.clamp(data.location.pitch,-.35,.95);this.app.weather.clock=data.clock;this.app.engine.setTime(data.clock);this.app.weather.set(data.weather);this.navigation=this.world.pois.find(p=>p.id===data.navigation)||null;if(!this.navigation&&data.navigationPoint&&Array.isArray(data.navigationPoint.position)&&data.navigationPoint.position.length===3&&data.navigationPoint.position.every(Number.isFinite))this.navigation={id:data.navigation||'personal',name:String(data.navigationPoint.name).slice(0,100),position:new THREE.Vector3().fromArray(data.navigationPoint.position),context:data.navigationPoint.context};this.activate();this.notice('Сохранение загружено.');
    }
    async continue(){try{const data=await this.saveManager.read();if(!data){this.notice('Сохранение не найдено.');return;}this.loadData(data);}catch(error){this.notice(error.message);}}
    applySettings(){
      this.settings.quality=['low','minimum','balanced'].includes(this.settings.quality)?this.settings.quality:'low';this.app.engine.setQuality(this.settings.quality);this.fx.setMaster(R.clamp(Number(this.settings.master)||0,0,1));this.app.sound.setMaster(this.fx.master);this.fx.musicVolume=R.clamp(Number(this.settings.music)||0,0,.5);this.applyStyle();
    }
    applyStyle(){
      this.app.engine.scene.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(this.styled.has(m))continue;this.styled.add(m);const originalKey=m.customProgramCacheKey();const previous=m.onBeforeCompile.bind(m);m.onBeforeCompile=shader=>{previous(shader);shader.uniforms.uCel={value:this.settings.toon?1:0};shader.fragmentShader='uniform float uCel;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',THREE.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;','dotNL = mix(dotNL, floor(dotNL * 3.0 + .5) / 3.0, uCel); vec3 irradiance = dotNL * directLight.color;'));m.userData.celShader=shader;};m.customProgramCacheKey=()=> originalKey+'|rubezh-cel-v1';m.needsUpdate=true;}});
      for(const m of this.styledMaterials||[])if(m.userData.celShader)m.userData.celShader.uniforms.uCel.value=this.settings.toon?1:0;
      this.styledMaterials=[];this.app.engine.scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){this.styledMaterials.push(m);if(m.userData.celShader)m.userData.celShader.uniforms.uCel.value=this.settings.toon?1:0;}});
    }
    update(dt){
      if(this.snowShader)this.snowShader.uniforms.uSnow.value=this.active&&this.state.season().id==='winter'?1:0;this.hitMarker=Math.max(0,this.hitMarker-dt);this.messageTime=Math.max(0,this.messageTime-dt);if(!this.active||this.paused){this.fx.update(0);return;}
      const a=this.app,inside=Boolean(a.interiors.context),night=this.state.powered(a.engine.hour),warm=this.station()==='fire'&&this.state.fireHours>0;
      this.state.tickJob(dt,this.station(),a.engine.hour,this.stationLocation(),this.state.hours+dt/100);this.state.tick(dt,{speed:this.vehicle.driving?0:a.player.speed,night,indoors:inside,rain:a.weather.kind==='rain',sheltered:this.world.sheltered(a.player.position),warm,aiming:this.combat.aiming,anomaly:!inside&&a.player.position.distanceTo(this.world.pois.find(p=>p.id==='bunker').position)<20});this.state.tickPower(dt,a.engine.hour);this.state.tickCrops(dt,a.weather.kind==='rain');
      this.vehicle.update(dt);this.combat.update(dt);a.actors.update(dt);this.world.update(dt);this.fx.update(dt);this.autosave+=dt;
      if(!inside){for(const poi of this.world.pois)if(poi.position.distanceTo(a.player.position)<14){if(poi.id!=='bunker'&&poi.id!=='helipad')this.state.event('visit',poi.id);}}
      const ext=a.world.data.extent,p=a.player.position,edge=Math.min(p.x-ext[0][0],ext[1][0]-p.x,p.z-ext[0][1],ext[1][1]-p.z);if(!inside&&edge<100){a.engine.scene.fog.near=4;a.engine.scene.fog.far=Math.max(55,edge*2);if(edge<20&&this.messageTime<=0)this.notice('Туман не выпускает за Рубеж.');}
      const season=this.state.season().id;if(season!==this.lastSeason){this.lastSeason=season;a.world.terrain.material.color.set(season==='winter'?0xe5e8de:season==='autumn'?0xc7b491:0xffffff);a.engine.cloudCover=season==='winter'?.5:a.engine.cloudCover;}
      if(this.styleGeneration!==a.interiors.generation){this.styleGeneration=a.interiors.generation;this.applyStyle();}
      if(this.state.vitals.health<=0)this.die();if(this.autosave>60){this.autosave=0;this.save(false);}
    }
  };
})(window.RUBEZH);
