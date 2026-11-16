(function(R){
  'use strict';
  R.SaveManager=class SaveManager{
    constructor(){this.key='RUBEZH_SURVIVAL_V3';this.db=null;this.fallback=false;this.busy=false;}
    async open(){
      try{this.db=await new Promise((resolve,reject)=>{const request=indexedDB.open('RUBEZH_OFFLINE',1);request.onupgradeneeded=()=>request.result.createObjectStore('saves');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('База сохранений занята.'));});}
      catch(error){this.fallback=true;}
    }
    envelope(data){const text=JSON.stringify(data);return {format:'RUBEZH',version:3,checksum:R.hash(text),data};}
    parse(value){const save=typeof value==='string'?JSON.parse(value):value;if(!save||save.format!=='RUBEZH'||save.version!==3||R.hash(JSON.stringify(save.data))!==save.checksum)throw new Error('Файл сохранения повреждён или имеет другую версию.');return save.data;}
    async write(data){
      if(this.busy)return false;this.busy=true;
      try{const envelope=this.envelope(data);if(this.db){await new Promise((resolve,reject)=>{const t=this.db.transaction('saves','readwrite');t.objectStore('saves').put(envelope,'current');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}else{const old=localStorage.getItem(this.key);if(old)localStorage.setItem(this.key+'_backup',old);localStorage.setItem(this.key,JSON.stringify(envelope));}return true;}finally{this.busy=false;}
    }
    async read(){const value=this.db?await new Promise((resolve,reject)=>{const q=this.db.transaction('saves','readonly').objectStore('saves').get('current');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);}):localStorage.getItem(this.key);return value?this.parse(value):null;}
    export(data){const blob=new Blob([JSON.stringify(this.envelope(data),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='RUBEZH_save_v4.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  };
})(window.RUBEZH);
