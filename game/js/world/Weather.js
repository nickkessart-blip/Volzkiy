(function(R){
  'use strict';
  R.Weather=class Weather{
    constructor(engine){
      this.engine=engine;this.kind='clear';this.autoTime=true;this.autoWeather=false;this.rainAmount=0;this.cloudAmount=.12;this.elapsed=0;this.clock=16.5;this.cycleIndex=0;this.root=new THREE.Group();this.root.name='Lightweight_weather';engine.scene.add(this.root);
      let seed=521;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const positions=new Float32Array(700*6);this.rainSeeds=[];for(let i=0;i<700;i++)this.rainSeeds.push([rand()*70-35,rand()*32,rand()*70-35]);
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));this.rain=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xc0d4dc,transparent:true,opacity:.45,depthWrite:false}));this.rain.frustumCulled=false;this.root.add(this.rain);
      const cloudGeometry=new THREE.IcosahedronGeometry(1,1),cloudMaterial=new THREE.MeshLambertMaterial({color:0xdce1da,flatShading:true});this.clouds=new THREE.InstancedMesh(cloudGeometry,cloudMaterial,75);this.clouds.name='Cloud_banks';this.clouds.frustumCulled=false;this.cloudSeeds=[];for(let i=0;i<75;i++)this.cloudSeeds.push([rand()*3200-1600,280+rand()*180,rand()*3200-1600,80+rand()*130]);this.root.add(this.clouds);
      const stars=[];for(let i=0;i<380;i++){const a=rand()*Math.PI*2,v=rand()*.94+.06,r=Math.sqrt(1-v*v);stars.push(Math.cos(a)*r*3900,v*3900,Math.sin(a)*r*3900);}
      const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));this.stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xd9e5ef,size:3.2,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false}));this.root.add(this.stars);
      this.snowGeometry=new THREE.BufferGeometry();this.snowGeometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(500*3),3));this.snow=new THREE.Points(this.snowGeometry,new THREE.PointsMaterial({color:0xe5ece7,size:.12,transparent:true,opacity:.85,depthWrite:false}));this.snow.frustumCulled=false;this.snow.visible=false;this.root.add(this.snow);
      this.dummy=new THREE.Object3D();this.set('clear');
    }
    planned(hours){const state=window.rubezh?.game?.state,seed=state?.seed||521,slot=Math.floor(hours/6),season=Math.floor(hours/(24*14))%4,r=R.random(R.hash(seed+':weather:'+slot))();return r<(season===1?.2:.4)?'clear':r<.65?'overcast':r<.9?'rain':'fog';}
    forecast(){const state=window.rubezh?.game?.state,h=state?.hours||0,remaining=6-h%6,names={clear:'ясно',overcast:'облачно',rain:state?.season().id==='winter'?'снег':'дождь',fog:'туман'};return 'Сейчас '+names[this.planned(h)]+'. Примерно через '+remaining.toFixed(1)+' игровых ч: '+names[this.planned(h+remaining+.01)]+'. Прогноз относится к погоде, туман на границе сохраняется.';}
    set(kind){if(!['clear','overcast','rain','fog'].includes(kind))return;this.kind=kind;this.elapsed=0;}
    update(dt,controls){
      this.elapsed+=dt;
      if(this.autoTime){this.clock=(this.clock+dt/100)%24;this.engine.setTime(this.clock);}else this.clock=this.engine.hour;
      if(this.autoWeather){const kind=this.planned(window.rubezh?.game?.state.hours||0);if(kind!==this.kind)this.set(kind);}
      const target=this.kind==='rain'?1:0,cloud=this.kind==='clear'?.16:this.kind==='fog'?.45:.92,factor=1-Math.exp(-dt*.65);this.rainAmount=THREE.MathUtils.lerp(this.rainAmount,target,factor);this.cloudAmount=THREE.MathUtils.lerp(this.cloudAmount,cloud,factor);
      const indoors=Boolean(controls.interiors.context),p=controls.mode==='walk'?controls.player.position:controls.focus;this.root.visible=!indoors;
      const state=this.kind,near=state==='fog'?25:state==='rain'?85:state==='overcast'?230:950,far=state==='fog'?620:state==='rain'?1800:state==='overcast'?3300:4400;this.engine.scene.fog.near=THREE.MathUtils.lerp(this.engine.scene.fog.near,indoors?45:near,factor);this.engine.scene.fog.far=THREE.MathUtils.lerp(this.engine.scene.fog.far,indoors?130:far,factor);
      this.engine.cloudCover=this.cloudAmount;this.engine.setTime(this.engine.hour);
      this.stars.position.set(p.x,0,p.z);this.stars.material.opacity=(1-this.engine.daylight)*(1-this.cloudAmount)*.9;
      this.clouds.visible=controls.mode==='walk';this.clouds.count=Math.round(12+this.cloudAmount*63);
      for(let i=0;i<this.clouds.count;i++){const c=this.cloudSeeds[i];this.dummy.position.set(p.x+c[0]+Math.sin(this.elapsed*.001)*200,c[1],p.z+c[2]);this.dummy.scale.set(c[3]*1.5,c[3]*.21,c[3]*.75);this.dummy.rotation.y=i*.6;this.dummy.updateMatrix();this.clouds.setMatrixAt(i,this.dummy.matrix);}this.clouds.instanceMatrix.needsUpdate=true;this.clouds.material.color.set(this.engine.daylight>.2?(state==='rain'?0x879592:0xc6cfca):0x34414c);
      const winter=Boolean(window.rubezh?.game?.active&&window.rubezh.game.state.season().id==='winter');
      this.rain.visible=this.rainAmount>.02&&!indoors&&controls.mode==='walk'&&!winter;this.snow.visible=this.rainAmount>.02&&!indoors&&controls.mode==='walk'&&winter;
      if(this.snow.visible){const a=this.snow.geometry.attributes.position.array,count=this.engine.quality==='minimum'?150:400;this.snow.geometry.setDrawRange(0,count);for(let i=0;i<count;i++){const s=this.rainSeeds[i];s[1]-=dt*1.7;if(s[1]<-1)s[1]+=33;const k=i*3;a[k]=p.x+s[0]+Math.sin(this.elapsed*.4+i)*.7;a[k+1]=p.y+s[1];a[k+2]=p.z+s[2];}this.snow.geometry.attributes.position.needsUpdate=true;}
      if(this.rain.visible){
        const count=this.engine.quality==='minimum'?200:500,arr=this.rain.geometry.attributes.position.array;this.rain.geometry.setDrawRange(0,count*2);this.rain.material.opacity=this.rainAmount*.5;
        for(let i=0;i<count;i++){const s=this.rainSeeds[i];s[1]-=dt*20;if(s[1]<-1)s[1]+=33;const x=p.x+s[0],y=p.y+s[1],z=p.z+s[2],k=i*6;arr[k]=x;arr[k+1]=y;arr[k+2]=z;arr[k+3]=x+.16;arr[k+4]=y+1.15;arr[k+5]=z+.07;}this.rain.geometry.attributes.position.needsUpdate=true;
      }
    }
  };
})(window.RUBEZH);
