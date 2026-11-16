(function(R){
  'use strict';
  R.SurvivalWorld=class SurvivalWorld{
    constructor(app){
      Object.assign(this,{app,world:app.world,assets:app.assets,interiors:app.interiors,state:app.game.state});this.root=new THREE.Group();this.root.name='Survival_locations';app.engine.scene.add(this.root);this.nodes=[];this.pois=[];this.npcs=[];this.lamps=[];this.publicId='';this.generation=-1;this.lastSeason='';this.obstacles=[];this.shelters=[];this.cropVisuals=new Map();this.world.survivalBlocker=(x,z)=>this.obstacles.some(b=>x>b[0]-.24&&x<b[1]+.24&&z>b[2]-.24&&z<b[3]+.24);
      this.bucket=new R.Bucket();this.glowBucket=new R.Bucket();this.buildLocations();this.buildGameplayPoints();this.buildRoadLights();this.buildForestResources();this.buildGrass();
      if(this.bucket.positions.length)this.root.add(this.bucket.mesh('Survival_static_geometry'));
      this.lightBulbs=this.glowBucket.mesh('Night_electric_lamps');this.lightBulbs.material=new THREE.MeshBasicMaterial({vertexColors:true});this.root.add(this.lightBulbs);
      this.nearLights=Array.from({length:3},()=>{const l=new THREE.PointLight(0xffd798,0,17,1.6);app.engine.scene.add(l);return l;});
      this.fireLight=new THREE.PointLight(0xffab59,0,13,1.8);app.engine.scene.add(this.fireLight);
      this.bagsRoot=new THREE.Group();this.bagsRoot.name='Persistent_dropped_loot';app.engine.scene.add(this.bagsRoot);this.bagsRoot.visible=false;this.bagsKey='';this.root.visible=false;
    }
    point(x,z){return new THREE.Vector3(x,this.world.heightAt(x,z),z);}
    safe(x,z,max=70){if(this.world.walkable(x,z))return this.point(x,z);for(let r=2;r<=max;r+=2)for(let i=0;i<20;i++){const a=i*Math.PI/10,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;if(this.world.walkable(xx,zz))return this.point(xx,zz);}throw new Error('Нет прохода у игровой точки '+x+','+z);}
    edge(building){
      let best=null,score=Infinity;
      for(let i=0;i<building.polygon.length;i++){
        const a=building.polygon[i],b=building.polygon[(i+1)%building.polygon.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<3)continue;
        const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,dx=-(b[1]-a[1])/length,dz=(b[0]-a[0])/length;
        for(const s of [-1,1]){const xx=x+dx*s*2.4,zz=z+dz*s*2.4;if(!this.world.walkable(xx,zz))continue;const value=this.world.roadDistance(xx,zz);if(value<score){score=value;best=this.point(xx,zz);}}
      }
      return best||this.safe(...building.center);
    }
    box(x,y,z,w,h,d,color,bucket=this.bucket){bucket.prism([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],y-h/2,h,new THREE.Color(color));}
    prop(name,p,options={},root=this.root){if(!this.assets.models.has(name))throw new Error('Модель не найдена: '+name);const m=this.assets.clone(name,{...options,position:p.toArray()});m.traverse(o=>{if(o.isMesh)o.userData.sharedAsset=true;});root.add(m);return m;}
    node(id,type,name,p,extra={}){const n={id,type,name,position:p,...extra};this.nodes.push(n);return n;}
    poi(id,name,p,evidence,type='landmark',extra={}){const poi={id,name,position:p,evidence,type,...extra};this.pois.push(poi);return poi;}
    buildLocations(){
      const data=this.world.data,retail=data.buildings.find(b=>b.id==='osm-way-355450333'),main=data.buildings.find(b=>b.kind==='main');
      this.poi('store','Пятёрочка',this.edge(retail),'Контур OSM; внутреннее устройство реконструировано','public');
      this.poi('library','Библиотека санатория',this.edge(main),'Библиотека на 1 этаже подтверждена официальным сайтом; вход и зал реконструированы','public');
      this.poi('port','Порт · пристань',this.safe(-1175,418),'Пристань OSM; причальные сооружения — игровая реконструкция');
      this.poi('ski','Горнолыжная база',this.safe(572,-210),'Комплекс подтверждён открытыми публикациями; выбранная игровая точка приблизительна');
      this.poi('helipad','Вертолётная площадка',this.safe(850,-390),'Со слов пользователя; площадка и положение реконструированы');
      this.poi('checkpoint','КПП посёлка',this.safe(-470,-320),'Со слов пользователя; игровое положение требует сверки');
      this.poi('bunker','Учебное убежище',this.safe(-315,-235),'Вымышленный вход и план на основе сообщения о местных бункерах','public');
      this.poi('camp','Заброшенный лагерь «Зарница»',this.safe(-180,520),'Авторская локация; не идентификация реального лагеря');
      this.poi('firestation','Пожарная часть',this.safe(-360,-340),'Со слов пользователя; пожарная часть и соседние огороды размещены условно');
      this.poi('stables','Конюшни и огороды',this.safe(-245,-195),'Со слов пользователя; положение реконструировано');
      this.poi('svet','Светёлка · ночные мельницы',this.safe(8,820),'Гора в OSM; мельницы — сюжетный вымысел');
      const home=this.app.details.entrances.find(e=>e.building.housing.number===4&&e.index===1);this.homeEntry=home;
      this.poi('home','Квартира бабушки · дом 4',home.position.clone(),'Реальный контур дома; персонаж и квартира вымышлены');
      for(const poi of this.pois){
        if(poi.type==='public'){
          this.node(poi.id,'public',poi.name,poi.position,{poi});const sign=R.label(poi.name,poi.id==='store'?3:2.1,.45);sign.position.copy(poi.position).add(new THREE.Vector3(0,2.4,0));this.root.add(sign);
        }
      }
      const workshop=this.safe(-415,-65);this.poi('workshop','Гаражная мастерская',workshop,'Гаражные зоны OSM; мастерская и механик вымышлены');
      this.node('bench','bench','Верстак',workshop.clone().add(new THREE.Vector3(1.2,0,0)));this.box(workshop.x,workshop.y+.75,workshop.z,1.9,.16,.8,0x887452);for(const x of [-.8,.8])this.box(workshop.x+x,workshop.y+.35,workshop.z,.12,.7,.7,0x526653);
      this.addNPC('mechanic','Механик Ильич',this.safe(workshop.x+3,workshop.z+1),'Мастерская держится на мелочах. За реле дам ключ от убежища.');
      this.obstacles.push([workshop.x-.95,workshop.x+.95,workshop.z-.4,workshop.z+.4]);
      for(const zone of data.details.garages){const ring=zone.polygon,cx=ring.reduce((a,p)=>a+p[0],0)/ring.length,cz=ring.reduce((a,p)=>a+p[1],0)/ring.length,p=this.safe(cx,cz);this.node('garage_'+zone.osm_id,'loot','Гаражный ящик',p,{table:'garage'});this.prop('cardboardBoxClosed',p,{width:.55});}
      this.node('workshop_crate','loot','Набор деталей для реле',this.safe(workshop.x-3,workshop.z),{table:'garage'});this.prop('cardboardBoxClosed',this.safe(workshop.x-3,workshop.z),{width:.8});
      const fire=this.safe(home.position.x+9,home.position.z+7);this.fire=fire;this.node('campfire','fire','Костёр',fire);
      for(let i=0;i<10;i++){const a=i*Math.PI/5;this.prop('rocks',this.point(fire.x+Math.cos(a)*.65,fire.z+Math.sin(a)*.65),{width:.23});}this.prop('campfire-logs',fire,{width:.85});this.prop('pot',fire.clone().add(new THREE.Vector3(0,.35,0)),{width:.38});
      const flame=new THREE.Mesh(new THREE.ConeGeometry(.28,.75,6),new THREE.MeshBasicMaterial({color:0xffb25c,transparent:true,opacity:.86}));flame.position.copy(fire).add(new THREE.Vector3(0,.55,0));this.root.add(flame);this.flame=flame;
      const checkpoint=this.pois.find(p=>p.id==='checkpoint').position;
      this.box(checkpoint.x+4,checkpoint.y+1.35,checkpoint.z,4,2.7,3.2,0x87988a);this.obstacles.push([checkpoint.x+2,checkpoint.x+6,checkpoint.z-1.6,checkpoint.z+1.6]);const security=this.safe(checkpoint.x+1,checkpoint.z+3);this.node('checkpoint_locker','loot','Ящик дежурного',security,{table:'security'});this.prop('cardboardBoxClosed',security,{width:.7});this.box(checkpoint.x,checkpoint.y+.95,checkpoint.z,7.4,.12,.13,0xd8d4bd);
      for(const side of [-1,1])for(let i=0;i<10;i++){const x=checkpoint.x+side*(7+i*3.5),z=checkpoint.z;this.box(x,this.world.heightAt(x,z)+1.2,z,.08,2.4,.08,0x647167);this.box(x+side*1.75,this.world.heightAt(x,z)+1.3,z,3.5,.06,.06,0x647167);}
      const pad=this.pois.find(p=>p.id==='helipad').position;this.box(pad.x,pad.y+.04,pad.z,22,.08,22,0x858a80);this.box(pad.x-2,pad.y+.1,pad.z,.65,.015,5,0xddd8b9);this.box(pad.x+2,pad.y+.1,pad.z,.65,.015,5,0xddd8b9);this.box(pad.x,pad.y+.1,pad.z,4,.015,.65,0xddd8b9);
      const port=this.pois.find(p=>p.id==='port').position;for(let i=0;i<9;i++)this.box(port.x-i*1.6,port.y+.15,port.z,1.5,.3,5.2,0x8a836c);this.node('port_water','water','Набрать сырую воду',port.clone());
      const camp=this.pois.find(p=>p.id==='camp').position;
      for(let i=0;i<3;i++){const p=this.safe(camp.x+(i-1)*15,camp.z+8);this.box(p.x,p.y+.12,p.z,8,.24,6.5,0x8f9681);this.box(p.x-3.7,p.y+1.4,p.z,.18,2.6,6.5,0x7b8b75);this.box(p.x+3.7,p.y+1.4,p.z,.18,2.6,6.5,0x7b8b75);this.box(p.x,p.y+1.4,p.z-3.2,7.6,2.6,.18,0x7b8b75);this.box(p.x,p.y+2.9,p.z,8.4,.18,7,0x566d5c);this.prop('bench',p.clone().add(new THREE.Vector3(0,.25,1.3)),{width:1.6});this.prop('cardboardBoxClosed',p.clone().add(new THREE.Vector3(0,.24,0)),{width:.6});this.obstacles.push([p.x-3.8,p.x-3.6,p.z-3.25,p.z+3.25],[p.x+3.6,p.x+3.8,p.z-3.25,p.z+3.25],[p.x-3.8,p.x+3.8,p.z-3.3,p.z-3.1]);this.node('camp_chest_'+i,'loot','Лагерный ящик',p.clone().add(new THREE.Vector3(0,.24,0)),{table:'camp'});}
      const firestation=this.pois.find(p=>p.id==='firestation').position;this.prop('firetruck',firestation,{depth:6});this.node('fire_locker','loot','Пожарный инвентарь',this.safe(firestation.x+4,firestation.z),{table:'firestation'});
      for(const base of [this.pois.find(p=>p.id==='stables').position,checkpoint.clone().add(new THREE.Vector3(-22,0,8))])for(let i=0;i<4;i++){const p=this.safe(base.x+(i%2)*4,base.z+Math.floor(i/2)*5);this.box(p.x,p.y+.07,p.z,2.5,.15,3.4,0x6c5943);this.node('garden_'+Math.round(p.x)+'_'+Math.round(p.z),'crop','Огородная грядка',p);}
      const stable=this.pois.find(p=>p.id==='stables').position;this.box(stable.x+9,stable.y+2.3,stable.z,11,.18,7,0x5e7562);for(const x of [4,14])for(const z of [-3,3])this.box(stable.x+x,stable.y+1.1,stable.z+z,.18,2.2,.18,0x8c7957);this.prop('horse',this.safe(stable.x+7,stable.z+1),{height:1.65});
      for(const number of [2,7,11]){const entry=this.app.details.entrances.find(e=>e.building.housing.number===number&&e.index===1),p=this.safe(entry.position.x+12,entry.position.z+8);for(const x of [-1.8,1.8]){this.box(p.x+x,p.y+1.2,p.z,.075,2.4,.075,0x6d8a84);}this.box(p.x,p.y+2.4,p.z,3.8,.08,.08,0x6d8a84);for(const x of [-.35,.35])this.box(p.x+x,p.y+1.45,p.z,.018,1.75,.018,0x53685e);this.box(p.x,p.y+.56,p.z,.8,.08,.38,0xb8a174);this.prop('bench',p.clone().add(new THREE.Vector3(4,0,0)),{width:1.7});this.prop('trashcan',p.clone().add(new THREE.Vector3(5.5,0,0)),{height:.7});}
      const svet=this.pois.find(p=>p.id==='svet').position;this.windmills=[];
      for(let i=0;i<3;i++){const p=this.safe(svet.x+(i-1)*22,svet.z+14),g=new THREE.Group();g.position.copy(p);this.root.add(g);const tower=R.box(g,0,5,0,.35,10,.35,0x899a87),hub=new THREE.Group();hub.position.y=9;g.add(hub);for(let k=0;k<3;k++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.4,5,.12),new THREE.MeshLambertMaterial({color:0xd5decb}));blade.position.y=2.5;const pivot=new THREE.Group();pivot.rotation.z=k*Math.PI*2/3;pivot.add(blade);hub.add(pivot);}this.windmills.push(hub);}
      for(const e of this.app.details.entrances){if(e.index!==1)continue;const p=this.safe(e.position.x+5,e.position.z+3);this.node('street_'+e.building.housing.number,'loot','Забытый ящик',p,{table:'wardrobe'});this.prop('cardboardBoxClosed',p,{width:.55});}
    }
    buildGameplayPoints(){
      const poi=id=>this.pois.find(p=>p.id===id).position,home=this.homeEntry.position,work=poi('workshop'),stable=poi('stables'),port=poi('port'),camp=poi('camp'),ski=poi('ski');
      this.addNPC('caretaker','Смотритель Семёныч',this.safe(stable.x-5,stable.z+3),'Насосу нужен фильтр. Вода важнее всего.');this.addNPC('portkeeper','Дежурный Нина',this.safe(port.x+4,port.z+4),'После двадцати с берега слышна старая частота.');
      const pump=this.safe(stable.x-7,stable.z+5);this.makePump(pump);this.obstacles.push([pump.x-.22,pump.x+.22,pump.z-.3,pump.z+.3]);this.node('pump','pump','Насос и накопитель',pump);this.pump=pump;
      const battery=this.safe(work.x+10,work.z-5);this.prop('cardboardBoxClosed',battery,{width:.7});this.node('battery_box','storyItem','Гаражный бокс · аккумулятор',battery,{item:'car_battery',note:'Подписано Ильичом: «Рабочий аккумулятор. Вернуть в мастерскую».'});
      this.node('camp_tape','storyItem','Коробка с кассетой «Зарница»',camp.clone().add(new THREE.Vector3(0,0,9.7)),{item:'cassette',note:'На кассете дата стёрта. Для магнитофона бабушки нужны батарейки.'});
      this.node('port_signal','storyItem','Запись светового сигнала',this.safe(port.x-10,port.z+3),{item:'port_note',night:true,note:'04 / короткий, короткий, длинный. На другом берегу свет отвечает на включение сети.'});
      this.node('ski_record','storyItem','Журнал лыжной базы',this.safe(ski.x+2,ski.z),{item:'weather_record',note:'Метеозапись: ветер усиливается перед сменой погоды. Дежурный порта сопоставит её с журналом.'});this.prop('bench',this.safe(ski.x+2,ski.z+2),{width:1.8});
      const beacon=poi('helipad').clone().add(new THREE.Vector3(0,0,2));this.node('beacon_console','beacon','Установить радиомаяк',beacon);this.beaconVisual=this.prop('televisionVintage',beacon,{height:.5});this.beaconVisual.visible=false;
      this.shelters.push({x:stable.x+9,z:stable.z,w:10,d:6},{x:camp.x,z:camp.z+8,w:7,d:6},{x:camp.x-15,z:camp.z+8,w:7,d:6},{x:camp.x+15,z:camp.z+8,w:7,d:6});
      // Visible growth stages are scaled instances of the existing carrot model.
      for(const node of this.nodes.filter(n=>n.type==='crop')){const g=new THREE.Group();for(const [x,z]of [[-.6,-.8],[.6,-.8],[-.6,.8],[.6,.8]]){const m=this.prop('crop-carrot',node.position.clone().add(new THREE.Vector3(x,.12,z)),{height:.4},g);}this.root.add(g);this.cropVisuals.set(node.id,g);}
    }
    makePump(position){
      // Reference: UNIPUMP ECO JET LA catalog, 480×275×600 mm envelope.
      // A compact authored game prop, without branding or borrowed photographic textures.
      const group=new THREE.Group();group.name='Water_pressure_station';group.position.copy(position);this.root.add(group);
      const cylinder=(radius,length,x,y,z,color,axis='z')=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,10),new THREE.MeshLambertMaterial({color,flatShading:true}));if(axis==='z')mesh.rotation.x=Math.PI/2;if(axis==='x')mesh.rotation.z=Math.PI/2;mesh.position.set(x,y,z);group.add(mesh);return mesh;};
      cylinder(.1375,.45,0,.22,0,0x476a83);for(const x of [-.11,.11])R.box(group,x,.04,0,.035,.08,.33,0x536663);R.box(group,0,.37,0,.22,.055,.28,0x4d5d61);cylinder(.075,.24,0,.47,.02,0x3c5c70);R.box(group,0,.57,.04,.13,.08,.12,0x777e70);cylinder(.02,.22,0,.47,-.22,0x98977f);cylinder(.022,.17,0,.37,-.33,0x9a997d,'y');R.box(group,0,.48,-.33,.12,.022,.022,0x9a997d);
      const sign=R.label('ВОДА · НОЧНОЙ НАСОС',1.9,.3);sign.position.copy(position).add(new THREE.Vector3(0,1.25,0));this.root.add(sign);this.pumpModel=group;
    }
    sheltered(position){return this.shelters.some(s=>Math.abs(position.x-s.x)<s.w/2&&Math.abs(position.z-s.z)<s.d/2);}
    addNPC(id,name,p,text,root=this.root){const model=this.prop('walker',p,{height:1.7},root);model.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(id==='grandma'?0x9b957a:0x8b9880);}});const npc={id,name,position:p,model,text,health:100};this.npcs.push(npc);return npc;}
    buildRoadLights(){
      for(const road of this.world.data.roads){if(!['residential','tertiary','service'].includes(road.kind))continue;for(let i=1;i<road.points.length;i++){const a=road.points[i-1],b=road.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<25)continue;const count=Math.floor(len/48);for(let k=0;k<count;k++){const t=(k+.5)/count,x=a[0]+(b[0]-a[0])*t+(b[1]-a[1])/len*4,z=a[1]+(b[1]-a[1])*t-(b[0]-a[0])/len*4;if(!this.world.walkable(x,z))continue;const y=this.world.heightAt(x,z);this.box(x,y+2.6,z,.1,5.2,.1,0x56665a);this.box(x,y+5.14,z,.6,.15,.42,0x8e9d89);this.box(x,y+5.05,z,.48,.04,.31,0xffdd9b,this.glowBucket);this.lamps.push(new THREE.Vector3(x,y+4.8,z));}}}
    }
    buildForestResources(){
      const rng=R.random(52418);this.resourceVisuals=[];
      for(let i=0;i<170;i++){const e=this.world.data.extent,x=e[0][0]+rng()*(e[1][0]-e[0][0]),z=e[0][1]+rng()*(e[1][1]-e[0][1]);if(!this.world.walkable(x,z)||this.world.roadDistance(x,z)<3)continue;const p=this.point(x,z),type=i%5===0?'berries':i%5===1?'herbs':i%5===2?'stone':'wood',n=this.node('gather_'+i,'gather',type==='berries'?'Ягодный куст':type==='herbs'?'Лекарственные травы':type==='stone'?'Камни':'Сухие ветки',p,{resource:type});
        if(type==='stone')n.visual=this.prop('rocks',p,{width:.5+rng()*.3});else if(type==='wood'){n.visual=this.prop('log',p,{depth:.8});}else{const m=this.prop(type==='berries'?'plant-bushsmall':'flower-purplea',p,{height:type==='berries'?.65:.35});n.visual=m;if(type==='berries')for(let j=0;j<4;j++){const berry=new THREE.Mesh(new THREE.IcosahedronGeometry(.045,0),new THREE.MeshLambertMaterial({color:0x80475d}));berry.position.set((j%2-.5)*.35,.4,Math.floor(j/2)*.3-.15);m.add(berry);}}
        this.resourceVisuals.push(n);
      }
      const home=this.homeEntry.position;for(let i=0;i<3;i++){const p=this.safe(home.x+12+i*3,home.z+12);this.node('near_wood_'+i,'gather','Сухие ветки',p,{resource:'wood'});this.box(p.x,p.y+.08,p.z,.8,.12,.09,0x7c6b4b);}
    }
    buildGrass(){
      const g=new THREE.BufferGeometry(),p=[],c=[],rng=R.random(1291);for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a)*.055,z=Math.sin(a)*.055;p.push(-x,0,-z,x,0,z,0,.34,0);for(let k=0;k<3;k++)c.push(.16,.25,.10);}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();
      const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true});m.onBeforeCompile=shader=>{shader.uniforms.uWind={value:0};shader.vertexShader='uniform float uWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(uWind + instanceMatrix[3].x * .4 + instanceMatrix[3].z * .3) * position.y * .12;');this.grassShader=shader;};this.grass=new THREE.InstancedMesh(g,m,1600);this.grass.frustumCulled=false;this.root.add(this.grass);this.grassSeeds=Array.from({length:1600},()=>[(rng()-.5)*70,(rng()-.5)*70,rng()]);this.grassCell='';this.dummy=new THREE.Object3D();
    }
    publicRoom(poi,controls){
      const I=this.interiors;if(I.context)I.exit(controls);I.outdoor={position:controls.player.position.clone(),yaw:controls.yaw,pitch:controls.pitch};I.context={kind:'public',id:poi.id,name:poi.name,floor:0};I.clear();I.context={kind:'public',id:poi.id,name:poi.name,floor:0};I.width=poi.id==='store'?18:poi.id==='bunker'?16:14;I.depth=poi.id==='store'?22:poi.id==='bunker'?30:16;
      const w=I.width/2,d=I.depth/2;I.box(0,-.1,0,I.width,.2,I.depth,poi.id==='bunker'?0x6d756a:0xb7bca9,false,'floors');I.wallX(-w,-d,d,null,0xb8bba8);I.wallX(w,-d,d,null,0xb8bba8);I.wallZ(-d,-w,w,null,0xb8bba8);I.wallZ(d,-w,w,0,0xb8bba8);I.box(0,2.74,0,I.width,.2,I.depth,0xc5c9b5,false,'ceilings');I.sign(poi.name.toUpperCase(),0,2.2,-d+.1,5);I.doors.push({type:'publicExit',position:new THREE.Vector3(0,0,d-.8)});I.gameNodes=[];
      if(poi.id==='store'){
        for(const x of [-5.6,-1.9,1.9,5.6])for(const z of [-6,-1,4]){
          I.box(x,.88,z,.08,1.76,2.9,0x788c76,false,'metal');I.colliders.push({minX:x-.675,maxX:x+.675,minZ:z-1.5,maxZ:z+1.5,minY:0,maxY:1.9});for(const y of [.2,.7,1.2,1.75]){I.box(x,y,z,1.36,.06,3,0xd1d0b9,false,'metal');for(let j=0;j<3;j++){const names=['can','bread','bottle-oil','carrot','apple'],name=names[(Math.round(x*10)+j+60)%5];this.prop(name,new THREE.Vector3(x+(j%2?-.36:.36),y+.04,z+(j-1)*.85),{maxSize:name==='bread'?.3:.22},I.root);}}
          I.gameNodes.push({id:'shelf_'+x+'_'+z,type:'loot',name:'Продуктовая полка',table:'supermarket',position:new THREE.Vector3(x+1.2,0,z)});
        }
        for(const x of [-4.2,4.2])I.box(x,.65,d-2,2.6,1.3,1.1,0x6d876c,true,'metal');I.sign('ПЯТЁРОЧКА',0,2.4,d-.12,4,Math.PI);
      }else if(poi.id==='library'){
        for(const x of [-5,-2,2,5])for(const z of [-4,0,4]){I.furniture('bookcaseOpen',x,z,{height:2});I.gameNodes.push({id:'books_'+x+'_'+z,type:'loot',table:'library',name:'Книжные полки',position:new THREE.Vector3(x+1,0,z)});}
        I.furniture('table',0,-6,{width:1.7});I.gameNodes.push({id:'journal',type:'journal',name:'Журнал энергетика',position:new THREE.Vector3(0,0,-5.3)});
      }else{
        I.wallZ(-1,-w,-1.2,null,0x8c9686);I.wallZ(-1,1.2,w,null,0x8c9686);I.sign('УБЕЖИЩЕ · 04',0,2.2,-1,3);
        for(let i=0;i<6;i++){const x=i%2?-5:5,z=-5-Math.floor(i/2)*3;I.furniture('cardboardBoxClosed',x,z,{width:1});I.gameNodes.push({id:'military_'+i,type:'loot',table:'bunker',name:'Военный ящик',position:new THREE.Vector3(x+(x<0?1:-1),0,z)});}
        I.furniture('table',0,-d+1,{width:2});I.gameNodes.push({id:'protocol',type:'protocol',name:'Аварийный протокол',position:new THREE.Vector3(0,0,-d+2)});
      }
      I.finish();this.world.root.visible=false;I.fill.visible=true;controls.mode='walk';controls.player.visible=true;controls.setPosition(0,0,d-1.65);controls.yaw=0;controls.pitch=.12;this.generation=-1;
    }
    contextKey(){const c=this.interiors.context;if(!c)return 'outdoor';if(c.kind==='public')return c.id;return c.entry.building.housing.number+':'+c.entry.index+':'+c.kind+':'+(c.number||c.floor);}
    indoorNodes(){
      const c=this.interiors.context;if(!c)return [];
      const nodes=(this.interiors.gameNodes||[]).map(n=>({...n,id:this.contextKey()+':'+n.id,household:c.kind==='apartment'?this.interiors.household?.type:null,occupied:c.kind==='apartment'&&this.interiors.household?.state==='occupied'&&!(c.entry.building.housing.number===4&&c.number===1),searched:c.kind==='apartment'&&this.interiors.household?.state==='searched'}));
      if(c.kind==='apartment'&&c.entry.building.housing.number===4&&c.number===1){
        const I=this.interiors,fridge=nodes.find(n=>n.id.endsWith(':fridge'));if(fridge){fridge.type='fridge';fridge.name='Холодильник · хранение';fridge.id='home_fridge';}nodes.push({id:'grandma',type:'npc',name:'Бабушка',npc:'grandma',position:new THREE.Vector3(-1.8,0,I.depth/2-1.5)},
          {id:'home_storage',type:'storage',name:'Домашний сундук',position:new THREE.Vector3(1.7,0,I.depth/2-1.35)},
          {id:'home_power',type:'power',name:'Щиток · ночная нагрузка',position:new THREE.Vector3(.1,0,I.depth/2-2.3)});
        if(this.generation!==I.generation){this.prop('walker',new THREE.Vector3(-1.8,0,I.depth/2-1.5),{height:1.62},I.root);this.prop('cardboardBoxClosed',new THREE.Vector3(1.7,0,I.depth/2-1.35),{width:.65},I.root);this.generation=I.generation;}
      }
      return nodes;
    }
    nearest(){const p=this.app.player.position,inside=Boolean(this.interiors.context),nodes=inside?this.indoorNodes():[...this.nodes,...this.npcs.map(n=>({...n,type:'npc',npc:n.id}))];let best=null,d=2.2;
      for(const n of nodes){const dist=p.distanceTo(n.position);if(dist<d&&this.app.game.interactionVisible(n.position)){best=n;d=dist;}}
      return best;
    }
    update(dt){
      const game=this.app.game,inside=Boolean(this.interiors.context),p=this.app.player.position;this.root.visible=game.active&&!inside;this.bagsRoot.visible=game.active;const contextKey=this.contextKey(),bags=game.corpses.filter(c=>c.context===contextKey&&this.state.containers[c.id]?.slots.length),bagsKey=contextKey+':'+bags.map(c=>c.id).join(',');if(bagsKey!==this.bagsKey){this.bagsKey=bagsKey;this.bagsRoot.clear();for(const bag of bags.slice(-40))this.prop('cardboardBoxClosed',bag.position,{width:.45},this.bagsRoot);}const powered=this.state.powered(this.app.engine.hour);const streetPowered=this.state.circuit('lights',this.app.engine.hour);this.lightBulbs.visible=streetPowered;this.beaconVisual.visible=this.state.flags.beaconInstalled===true&&!inside;this.flame.visible=this.state.fireHours>0;this.flame.scale.y=.85+Math.sin(this.state.hours*277)*.15;this.fireLight.position.copy(this.fire).add(new THREE.Vector3(0,1,0));this.fireLight.intensity=!inside&&this.flame.visible?8:0;
      for(const hub of this.windmills)if(powered)hub.rotation.z+=dt*.9;
      const nearby=this.lamps.filter(l=>l.distanceToSquared(p)<10000).sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));this.nearLights.forEach((l,i)=>{if(nearby[i])l.position.copy(nearby[i]);l.intensity=!inside&&streetPowered&&nearby[i]?7:0;});
      if(inside){this.interiors.fill.intensity=powered?.85:.3;this.indoorNodes();}
      const cell=Math.floor(p.x/15)+':'+Math.floor(p.z/15)+':'+game.settings.grass,season=this.state.season();
      this.grass.visible=!inside&&game.settings.grass&&this.app.engine.quality!=='minimum'&&season.id!=='winter';
      if(this.grass.visible&&cell!==this.grassCell){this.grassCell=cell;let count=0;for(const s of this.grassSeeds){const x=Math.floor(p.x/15)*15+s[0],z=Math.floor(p.z/15)*15+s[1];if(!this.world.walkable(x,z)||this.world.roadDistance(x,z)<2)continue;this.dummy.position.set(x,this.world.heightAt(x,z)+.01,z);this.dummy.rotation.y=s[2]*6.28;this.dummy.scale.setScalar(.6+s[2]*.9);this.dummy.updateMatrix();this.grass.setMatrixAt(count++,this.dummy.matrix);}this.grass.count=count;this.grass.instanceMatrix.needsUpdate=true;}
      if(this.grassShader)this.grassShader.uniforms.uWind.value=this.state.hours*100;
      for(const n of this.resourceVisuals)if(n.visual)n.visual.visible=n.position.distanceToSquared(p)<10000&&(this.state.hours-(this.state.flags['gather:'+n.id]??-100)>=24)&&(n.resource!=='berries'||season.berries);
      for(const [id,visual]of this.cropVisuals){const c=this.state.crops[id];visual.visible=Boolean(c)&&!inside;if(c){const scale=.25+Math.min(1,c.growth/72)*.75;for(const child of visual.children)child.scale.setScalar(scale);}}
      if(this.lastSeason!==season.id){this.lastSeason=season.id;this.grass.material.color.set(season.id==='winter'?0xc5d3ce:season.id==='autumn'?0xc0a267:0xffffff);}
    }
  };
})(window.RUBEZH);
