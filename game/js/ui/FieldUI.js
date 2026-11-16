(function(R){
  'use strict';
  const $=id=>document.getElementById(id);
  R.FieldUI=class FieldUI{
    constructor(app){
      Object.assign(this,app);this.homes=this.world.data.buildings.filter(b=>b.housing).sort((a,b)=>a.housing.number-b.housing.number);
      for(const b of this.homes){const o=document.createElement('option');o.value=b.id;o.textContent='Безымянная, '+b.housing.number;$('house-select').append(o);}
      $('house-select').addEventListener('change',()=>this.houseChanged());$('entrance-select').addEventListener('change',()=>this.unitsChanged());this.houseChanged();
      $('approach-house').addEventListener('click',()=>{this.controls.atEntrance(this.selectedEntry());this.ui.updateMode();this.ui.toggleSidebar(true);});
      $('enter-house').addEventListener('click',()=>{this.controls.atEntrance(this.selectedEntry(),true);this.ui.updateMode();this.ui.toggleSidebar(true);});
      $('enter-unit').addEventListener('click',()=>{
        const e=this.selectedEntry(),number=Number($('unit-select').value);this.controls.atEntrance(e,true);let selected=null;for(let f=0;f<e.building.housing.floors;f++)if(this.interiors.units(e,f).includes(number)){selected=this.interiors.doors.find(d=>d.type==='apartment'&&d.number===number);break;}
        if(selected){this.controls.setPosition(...selected.position.toArray());this.interiors.enterApartment(selected,this.controls);}this.ui.updateMode();this.ui.toggleSidebar(true);
      });
      $('weather').addEventListener('change',e=>this.weather.set(e.target.value));$('auto-time').addEventListener('change',e=>this.weather.autoTime=e.target.checked);$('auto-weather').addEventListener('change',e=>this.weather.autoWeather=e.target.checked);
      $('time').addEventListener('input',e=>{this.weather.autoTime=false;$('auto-time').checked=false;this.weather.clock=Number(e.target.value);});
      $('leave-interior').addEventListener('click',()=>this.interiors.exit(this.controls));$('flashlight-btn').addEventListener('click',()=>this.toggleFlashlight());$('interact-touch').addEventListener('click',()=>this.controls.onInteract?this.controls.onInteract():this.interiors.interact(this.controls));
      window.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||e.repeat)return;if(e.code==='KeyF')this.toggleFlashlight();});
      $('asset-count').textContent=this.assets.models.size;this.lastMode='';
    }
    selectedEntry(){return this.details.entrances.find(e=>e.building.id===$('house-select').value&&e.index===Number($('entrance-select').value));}
    houseChanged(){const b=this.homes.find(b=>b.id===$('house-select').value),h=b.housing;$('house-facts').textContent=h.series+' · '+h.floors+' эт. · '+h.entrances+' подъезда · '+h.apartments+' квартир';$('entrance-select').replaceChildren();for(let i=1;i<=h.entrances;i++){const o=document.createElement('option');o.value=i;o.textContent='Подъезд '+i;$('entrance-select').append(o);}this.unitsChanged();}
    unitsChanged(){const e=this.selectedEntry();$('unit-select').replaceChildren();for(let f=0;f<e.building.housing.floors;f++)for(const number of this.interiors.units(e,f)){const o=document.createElement('option');o.value=number;o.textContent='Кв. '+number+' · '+(f+1)+' этаж';$('unit-select').append(o);}}
    toggleFlashlight(){this.engine.flashlightEnabled=!this.engine.flashlightEnabled;$('flashlight-btn').classList.toggle('active',this.engine.flashlightEnabled);$('flashlight-btn').setAttribute('aria-pressed',String(this.engine.flashlightEnabled));}
    update(){
      const walk=this.controls.mode==='walk',inside=Boolean(this.interiors.context);document.body.classList.toggle('walking',walk);$('field-status').hidden=!walk;$('leave-interior').hidden=!inside;$('interior-note').hidden=!inside;
      $('field-place').textContent=inside?this.interiors.description():'Волжский Утёс · улица';
      const time=this.engine.hour,minutes=Math.floor(time*60)%1440,text=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');$('world-clock').textContent=text;$('time-label').textContent=text;if(this.weather.autoTime)$('time').value=time;
      const door=walk?this.interiors.nearest(this.controls):null;$('interaction').hidden=!door;
      if(door){const text=door.type==='entrance'?'Дом '+door.entry.building.housing.number+' · войти в подъезд '+door.entry.index:door.type==='apartment'?'Войти в квартиру '+door.number:door.type==='exit'?'Выйти на улицу':'Вернуться в подъезд';$('interaction-label').textContent=text;}
      const mode=this.controls.mode+String(this.controls.tour);if(mode!==this.lastMode){this.ui.updateMode();this.lastMode=mode;}
      $('keys-live').textContent=walk?'WASD — идти · Shift — бег · E — дверь · F — фонарь · мышь — камера':'WASD — обзор · мышь — поворот · колесо — масштаб';
      this.details.update(this.controls.focus);
    }
  };
})(window.RUBEZH);
