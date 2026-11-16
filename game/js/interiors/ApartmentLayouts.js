(function(R){
  'use strict';
  const P=R.InteriorSystem.prototype;
  P.apartmentPlan=function(context){
    const h=context.entry.building.housing,hash=R.hash(h.number+':'+context.entry.index+':'+context.number),small=h.number>=2&&h.number<=9;
    let count=small?[1,2,3][context.number%3]:[1,2,3,4][context.number%4];
    if([17,18,19].includes(h.number)&&context.number%7===0)count=5;
    const sizes={1:[6.8,7.2],2:[8.2,8.2],3:[8.6,10.4],4:[9,10.6],5:[9.6,13.6]},[width,depth]=sizes[count];
    return {rooms:count,width,depth,seed:hash,source:'Expanded TPS reconstruction; circulation adapted from 1-467A-17; not an as-built plan',combined:count===5};
  };
  P.buildApartment=function(){
    this.clear();const c=this.context,plan=this.apartmentPlan(c),rand=R.random(plan.seed);this.plan=plan;this.width=plan.width;this.depth=plan.depth;this.gameNodes=[];
    const w=this.width/2,d=this.depth/2,hall=.9,utility=-d+2.9,wall=[0xc7ceb8,0xd2c9b8,0xc6d0ca,0xd6cbbc][Math.floor(rand()*4)],wood=[0x9c805e,0xa18d6e,0x887d66][Math.floor(rand()*3)];
    this.box(0,-.07,0,this.width,.14,this.depth,wood,false,'floors');this.box(0,2.72,0,this.width,.16,this.depth,0xe4e0cf,false,'ceilings');
    this.wallX(-w,-d,d,null,wall);this.wallX(w,-d,d,null,wall);this.wallZ(-d,-w,w,null,wall);this.wallZ(d,-w,w,0,wall);
    this.box(0,1.04,d-.06,1,2.08,.07,0x725c45,true,'wood');this.sign('В ПОДЪЕЗД',0,2.23,d-.14,1.3,Math.PI);this.doors.push({type:'landing',position:new THREE.Vector3(0,0,d-.65),floor:0});
    const leftDoors=[-d+1.25],rightDoors=[-d+1.25],rows=Math.ceil(plan.rooms/2),start=utility+.15,end=d-.12,rowDepth=(end-start)/rows;
    this.wallZ(utility,-w,-hall,null,wall);this.wallZ(utility,hall,w,null,wall);
    this.rooms=[];
    for(let i=0;i<plan.rooms;i++){
      const side=i%2===0?-1:1,row=Math.floor(i/2),z0=start+row*rowDepth,z1=start+(row+1)*rowDepth,x0=side<0?-w:-hall,x1=side<0?hall:w;
      const centerX=side*(w+hall)/2,doorZ=(z0+z1)/2;(side<0?leftDoors:rightDoors).push(doorZ);
      if(row>0)this.wallZ(z0,side<0?-w:hall,side<0?-hall:w,null,wall);
      const bedroom=i>0||plan.rooms===1;
      this.rooms.push({type:bedroom?'bedroom':'living',x:centerX,z:doorZ,width:w-hall,depth:rowDepth});
      const windowX=side*(w-.06);this.box(windowX,1.65,doorZ,.025,1.35,1.3,0x8b9d9b);this.box(windowX-side*.02,1.65,doorZ,.03,1.35,.045,0xe8e6db);
      this.box(side*(w-.13),.35,doorZ,.13,.56,.92,0xbac0af,true,'metal');
      if(bedroom){
        this.furniture(i===1&&rowDepth>3.1?'bedDouble':'bedSingle',side*(w-.68),z0+1.14,{depth:1.96,rotation:0});
        if(rowDepth>2.8)this.furniture('table',centerX,z1-.39,{width:.85});
        if(rand()>.25)this.furniture('chair',side*(hall+.42),z1-.45,{height:.78,rotation:side<0?-Math.PI/2:Math.PI/2});
      }else{
        this.furniture('loungeSofa',centerX,z1-.48,{width:Math.min(1.8,w-hall-.3),rotation:Math.PI});
        this.furniture('televisionVintage',centerX,z0+.27,{height:.52,collision:false});this.box(centerX,.2,z0+.27,1,.4,.4,0x79694e,true,'wood');
        this.furniture('rugRectangle',centerX,doorZ,{width:1.2,collision:false});
      }
      this.gameNodes.push({id:'wardrobe-'+i,type:'loot',table:'wardrobe',name:bedroom?'Тумба с одеждой':'Шкаф',position:new THREE.Vector3(side*(hall+.38),0,z0+.44)});
      const box=this.furniture('cardboardBoxClosed',side*(w-.35),z1-.4,{width:.42,collision:false});box.visible=rand()>.22;
      if(rand()>.45)this.furniture('bookcaseOpen',side*(w-.21),z1-.42,{height:1.45,rotation:side<0?Math.PI/2:-Math.PI/2,collision:false});
    }
    if(plan.rooms===1){rightDoors.push((start+end)/2);this.furniture('loungeSofa',(w+hall)/2,d-.55,{width:1.8,rotation:Math.PI});this.furniture('table',(w+hall)/2,start+.5,{width:.9});}
    this.wallWithDoorsX(-hall,-d,plan.rooms===1?utility:d,leftDoors.filter(z=>plan.rooms!==1||z<utility),wall);this.wallWithDoorsX(hall,-d,plan.rooms===1?utility:d,rightDoors.filter(z=>plan.rooms!==1||z<utility),wall);
    const kx=-w+.34,kz=-d+.37;
    this.box(-(w+hall)/2,.015,-d+1.24,w-hall,.025,2.48,0xa5b6ac,false,'tiles');
    this.box((w+hall)/2,.015,-d+1.24,w-hall,.025,2.48,0xb9c5ba,false,'tiles');
    this.furniture('kitchenSink',kx,kz,{height:.86});this.furniture('kitchenCabinet',kx,kz+.67,{height:.85});this.furniture('kitchenStove',kx,kz+1.37,{height:.86});
    this.furniture('kitchenFridge',-hall-.4,-d+.38,{height:1.7});this.furniture('table',-(w+hall)/2,utility-.32,{width:.72,collision:false});
    this.furniture('bathtub',(w+hall)/2,-d+.4,{width:Math.min(1.55,w-hall-.15)});this.furniture('toilet',w-.35,utility-.45,{height:.65,rotation:-Math.PI/2});this.furniture('bathroomSink',hall+.32,utility-.35,{height:.76,rotation:Math.PI});
    this.gameNodes.push({id:'fridge',type:'loot',table:'kitchen',name:'Холодильник',position:new THREE.Vector3(-hall-1,0,-d+.58)},
      {id:'bathroom',type:'loot',table:'bathroom',name:'Аптечный шкафчик',position:new THREE.Vector3(hall+.55,0,utility-.6)},
      {id:'stove',type:'stove',name:'Электроплита',position:new THREE.Vector3(kx+.7,0,kz+1.37)},
      {id:'bed',type:'rest',name:'Отдохнуть 4 часа',position:new THREE.Vector3(-(w+hall)/2,0,Math.min(d-.8,start+1.5))});
    this.sign('КВ. '+c.number+' · '+plan.rooms+' КОМН.',0,2.25,-d+.08,2.25);
    const hh=R.hash(c.entry.building.housing.number+':'+c.entry.index+':'+c.number);this.household={type:['pensioner','mechanic','family','medic','fisher'][hh%5],state:['abandoned','searched','abandoned','occupied'][hh%4]};
    this.finish();
  };
  const oldClear=P.clear;P.clear=function(){oldClear.call(this);this.gameNodes=[];this.plan=null;this.household=null;};
  const oldSurface=P.surfaceAt;P.surfaceAt=function(x,z,y){if(this.context&&this.context.kind==='public')return Math.abs(x)<this.width/2&&Math.abs(z)<this.depth/2?0:null;return oldSurface.call(this,x,z,y);};
  const oldNearest=P.nearest;P.nearest=function(controls){if(this.context&&this.context.kind==='public'){const p=controls.player.position;return this.doors.find(d=>d.type==='publicExit'&&d.position.distanceTo(p)<1.8)||null;}return oldNearest.call(this,controls);};
  const oldInteract=P.interact;P.interact=function(controls){const n=this.nearest(controls);if(n?.type==='publicExit'){this.exit(controls);return true;}return oldInteract.call(this,controls);};
  const oldUpdate=P.update;P.update=function(controls){if(this.context?.kind==='public')return;oldUpdate.call(this,controls);};
  const oldDescription=P.description;P.description=function(){if(this.context?.kind==='public')return this.context.name+' · игровая реконструкция';if(this.context?.kind==='apartment'&&this.plan)return 'Дом '+this.context.entry.building.housing.number+' · кв. '+this.context.number+' · '+this.plan.rooms+' комнат'+(this.plan.combined?' · объединённая':'');return oldDescription.call(this);};
})(window.RUBEZH);
