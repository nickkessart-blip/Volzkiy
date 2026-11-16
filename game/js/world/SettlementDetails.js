(function(R){
  'use strict';
  const C=n=>new THREE.Color(n);
  R.SettlementDetails=class SettlementDetails{
    constructor(world,assets){
      this.world=world;this.assets=assets;this.root=new THREE.Group();this.root.name='Settlement_evidence_reconstruction';world.root.add(this.root);this.entrances=[];this.labels=[];world.entrySteps=[];world.settlementMeshes=[];
      this.solid=new R.Bucket();this.trim=new R.Bucket();this.glass=new R.Bucket();this.panels=new R.Bucket();
      for(const b of world.data.buildings)if(b.housing)this.house(b);
      this.garages();this.pitches();this.retail();this.yards();
      for(const [b,name] of [[this.solid,'Settlement_structures'],[this.trim,'Window_frames_panel_joints'],[this.glass,'Residential_glazing'],[this.panels,'Panel_inserts_balconies']]){const mesh=b.mesh(name);mesh.castShadow=true;this.root.add(mesh);world.settlementMeshes.push(mesh);}
      this.root.updateMatrixWorld(true);
    }
    rect(x,z,tx,tz,nx,nz,u0,u1,v0,v1){return[[x+tx*u0+nx*v0,z+tz*u0+nz*v0],[x+tx*u1+nx*v0,z+tz*u1+nz*v0],[x+tx*u1+nx*v1,z+tz*u1+nz*v1],[x+tx*u0+nx*v1,z+tz*u0+nz*v1]];}
    face(bucket,a,t,n,u0,u1,y0,y1,offset,shade){
      const p=[a[0]+t[0]*u0+n[0]*offset,a[1]+t[1]*u0+n[1]*offset],q=[a[0]+t[0]*u1+n[0]*offset,a[1]+t[1]*u1+n[1]*offset];
      bucket.quad([p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]],C(shade));
    }
    edges(b){
      const area=b.polygon.reduce((s,p,i)=>{const q=b.polygon[(i+1)%b.polygon.length];return s+p[0]*q[1]-q[0]*p[1];},0),sign=area>0?-1:1;
      return b.polygon.map((p,i)=>{const q=b.polygon[(i+1)%b.polygon.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);const t=[(q[0]-p[0])/l,(q[1]-p[1])/l];return{p,q,l,t,n:[-t[1]*sign,t[0]*sign]};});
    }
    house(b){
      const h=b.housing,base=this.world.baseHeights.get(b.id),edges=this.edges(b),long=Math.max(...edges.map(e=>e.l));
      const front=edges.filter(e=>e.l>long*.72).sort((a,b)=>(a.n[0]+a.n[1]*.25)-(b.n[0]+b.n[1]*.25))[0];
      const frontEdges=h.number===1?edges.filter(e=>e.l>long*.72&&e.n[0]<-.25&&e.n[1]<-.25):[front];
      b.entryEdge={p:front.p,q:front.q,normal:front.n};
      const short=edges.filter(e=>e.l>8&&e.l<long*.55);b.sectionArea=Math.abs(b.polygon.reduce((s,p,i)=>{const q=b.polygon[(i+1)%b.polygon.length];return s+p[0]*q[1]-q[0]*p[1];},0))/2/h.entrances;b.sectionWidth=front.l/h.entrances;b.sectionDepth=short.length?Math.min(...short.map(e=>e.l)):12.2;
      for(const e of edges){
        if(e.l<7)continue;
        const cols=Math.max(2,Math.round(e.l/3.05));
        this.face(this.panels,e.p,e.t,e.n,0,e.l,base,base+.65,.025,0x4b5249);
        for(let floor=0;floor<h.floors;floor++){
          const y=base+.75+floor*h.floorHeight;
          this.face(this.trim,e.p,e.t,e.n,0,e.l,y-.15,y-.12,.06,0x898e83);
          for(let col=0;col<cols;col++){
            const u=(col+.5)*e.l/cols,w=e.l/cols;
            this.face(this.trim,e.p,e.t,e.n,u-w/2,u-w/2+.025,base+.7,base+b.height-.4,.065,0x8d9388);
            if(e.l<long*.35&&col>0&&col<cols-1)continue;
            if((b.housing.number===1&&(col%4===0))||(b.housing.number>=11&&col%5===0))this.face(this.panels,e.p,e.t,e.n,u-w*.44,u+w*.44,y-.1,y+2.6,.045,0x9dac91);
            const count=h.entrances/frontEdges.length;if(floor===0&&frontEdges.includes(e)&&Array.from({length:count},(_,i)=>(i+.5)*e.l/count).some(v=>Math.abs(v-u)<1.5))continue;
            const ww=col%3===0?1.8:1.35,y0=y+.35;
            this.face(this.trim,e.p,e.t,e.n,u-ww/2-.09,u+ww/2+.09,y0-.09,y0+1.55,.10,0xdfdfd2);
            this.face(this.glass,e.p,e.t,e.n,u-ww/2,u+ww/2,y0,y0+1.45,.115,(floor+col)%7===0?0x81908c:0x42565a);
            this.face(this.trim,e.p,e.t,e.n,u-.025,u+.025,y0,y0+1.45,.13,0xd8d8cd);
            if(floor>0&&e.l>long*.7&&col%3===1&&!frontEdges.includes(e)){
              const poly=this.rect(e.p[0]+e.t[0]*u,e.p[1]+e.t[1]*u,...e.t,...e.n,-1.2,1.2,.05,.92);
              this.solid.prism(poly,y-.15,.14,C(0xa4a79a),C(0xc2c3b2));
              this.face(this.panels,e.p,e.t,e.n,u-1.2,u+1.2,y,y+.85,.91,b.housing.number===1&&floor===1?0x507b96:0xb9c6ba);
            }
          }
        }
        this.face(this.trim,e.p,e.t,e.n,0,e.l,base+b.height-.28,base+b.height,.08,0xc9ccbd);
      }
      for(let i=0;i<h.entrances;i++){
        const face=frontEdges[Math.min(frontEdges.length-1,Math.floor(i/(h.entrances/frontEdges.length)))],per=h.entrances/frontEdges.length,rank=i%per,u=(rank+.5)*face.l/per,x=face.p[0]+face.t[0]*u,z=face.p[1]+face.t[1]*u;
        const n=face.n,t=face.t,ground=this.world.heightAt(x+n[0]*3.8,z+n[1]*3.8);
        const doorBottom=base+.05,doorTop=doorBottom+2.13;
        this.face(this.trim,[x,z],t,n,-.63,.63,doorBottom-.05,doorTop+.08,.1,0xbcc1ad);
        this.face(this.panels,[x,z],t,n,-.53,.53,doorBottom,doorTop,.13,0x3d675d);
        this.face(this.trim,[x,z],t,n,.28,.32,doorBottom+.9,doorBottom+1.2,.15,0xd4bd78);
        this.solid.prism(this.rect(x,z,...t,...n,-1.05,1.05,.0,1.45),doorTop+.12,.12,C(0x717c73),C(0x8c9486));
        const rise=Math.max(.08,doorBottom-ground),steps=Math.max(1,Math.ceil(rise/.18)),stepDepth=.65+steps*.28;
        for(let k=0;k<steps;k++){
          const depth=.65+(steps-1-k)*.28,top=ground+(k+1)*rise/steps;
          this.solid.prism(this.rect(x,z,...t,...n,-.88,.88,.05,depth),ground+k*rise/steps,rise/steps,C(0x9a9c8d),C(0xb1b4a1));
          this.world.entrySteps.push({x,z,t,n,half:.88,depth,top});
        }
        const p=[x+n[0]*(stepDepth+1.0),z+n[1]*(stepDepth+1.0)];
        const entry={building:b,index:i+1,position:new THREE.Vector3(p[0],this.world.heightAt(...p),p[1]),normal:n,door:[x,z],base,stepDepth};this.entrances.push(entry);
        const sign=R.label((i+1)+' ПОДЪЕЗД',1.4,.28);sign.position.set(x+n[0]*.17,doorTop+.25,z+n[1]*.17);sign.rotation.y=Math.atan2(n[0],n[1]);this.root.add(sign);this.labels.push(sign);
        const num=R.label(String(h.number),.68,.55,'#244d65','#f2e8c4');num.position.set(x+t[0]*1.3+n[0]*.12,doorBottom+2.25,z+t[1]*1.3+n[1]*.12);num.rotation.y=sign.rotation.y;this.root.add(num);this.labels.push(num);
      }
    }
    garages(){
      this.garageBayCount=0;this.garageAreaCount=0;
      for(const g of this.world.data.details.garages){
        const edges=this.edges(g),e=edges.sort((a,b)=>b.l-a.l)[0];if(!e||e.l<4)continue;
        const center=g.polygon.reduce((a,p)=>[a[0]+p[0]/g.polygon.length,a[1]+p[1]/g.polygon.length],[0,0]);
        const base=Math.max(...g.polygon.map(p=>this.world.heightAt(...p))),area=Math.abs(g.polygon.reduce((s,p,i)=>{const q=g.polygon[(i+1)%g.polygon.length];return s+p[0]*q[1]-q[0]*p[1];},0))/2;
        if(area/e.l>18){continue;}
        this.garageAreaCount++;this.solid.prism(g.polygon,base,2.65,C(0x8b8d7c),C(0x697269));
        const bays=Math.max(1,Math.floor(e.l/3.2));this.garageBayCount+=bays;
        for(let i=0;i<bays;i++){const u=(i+.5)*e.l/bays;this.face(this.panels,e.p,e.t,e.n,u-1.25,u+1.25,base+.05,base+2.22,.045,i%4===0?0x647e77:0x586862);this.face(this.trim,e.p,e.t,e.n,u-.015,u+.015,base+.07,base+2.2,.06,0x92977f);}
        this.world.buildingBounds.push({minX:Math.min(...g.polygon.map(p=>p[0])),maxX:Math.max(...g.polygon.map(p=>p[0])),minZ:Math.min(...g.polygon.map(p=>p[1])),maxZ:Math.max(...g.polygon.map(p=>p[1])),polygon:g.polygon});
      }
    }
    pitches(){
      for(const p of this.world.data.details.pitches){
        const edges=this.edges(p),e=edges.sort((a,b)=>b.l-a.l)[0];if(!e)continue;
        const heights=p.polygon.map(q=>this.world.heightAt(...q)),base=Math.max(...heights)+.14;
        this.solid.prism(p.polygon,base,.035,C(0x637355),C(0x637355));
        for(const edge of edges)this.solid.prism(this.rect(...edge.p,...edge.t,...edge.n,0,edge.l,-.045,.045),base+.045,.02,C(0xdddccc),C(0xdddccc));
        if(p.tags.sport==='soccer'){
          const c=p.polygon.reduce((a,q)=>[a[0]+q[0]/p.polygon.length,a[1]+q[1]/p.polygon.length],[0,0]),depth=Math.min(...edges.map(t=>t.l));
          this.solid.prism(this.rect(...c,...e.t,...e.n,-.04,.04,-depth*.45,depth*.45),base+.05,.025,C(0xe3dfc7),C(0xe3dfc7));
          for(const sign of [-1,1]){const x=c[0]+e.t[0]*e.l*.45*sign,z=c[1]+e.t[1]*e.l*.45*sign,w=Math.min(5.5,depth*.45);for(const side of [-1,1])this.solid.prism(this.rect(x,z,...e.t,...e.n,-.045,.045,side*w/2-.045,side*w/2+.045),base,2.1,C(0xd8d4bf),C(0xd8d4bf));this.solid.prism(this.rect(x,z,...e.t,...e.n,-.045,.045,-w/2,w/2),base+2.05,.09,C(0xd8d4bf),C(0xd8d4bf));}
        }
      }
    }
    retail(){
      const b=this.world.data.buildings.find(b=>b.kind==='retail');if(!b)return;const base=this.world.baseHeights.get(b.id);
      const e=this.edges(b).filter(e=>e.l>25).sort((a,b)=>(b.n[1]*-1+b.n[0])-(a.n[1]*-1+a.n[0]))[0];
      const x=(e.p[0]+e.q[0])/2,z=(e.p[1]+e.q[1])/2;
      this.face(this.panels,e.p,e.t,e.n,0,e.l,base+.5,base+3.5,.08,0xa6acaa);
      const sign=R.label('ПЯТЁРОЧКА',12,1.5,'#ece8db','#ad3b36');sign.position.set(x+e.n[0]*.18,base+5.1,z+e.n[1]*.18);sign.rotation.y=Math.atan2(e.n[0],e.n[1]);this.root.add(sign);this.labels.push(sign);
      this.face(this.panels,e.p,e.t,e.n,e.l*.32,e.l*.55,base+.1,base+2.8,.12,0x5b8c48);
      for(let k=0;k<3;k++){const u=e.l*(.64+k*.1);this.face(this.glass,e.p,e.t,e.n,u,u+e.l*.075,base+1,base+2.5,.13,0x43534d);}
      const kiosk=this.world.data.buildings.find(b=>b.kind==='market_candidate');if(kiosk){const ke=this.edges(kiosk).sort((a,b)=>b.l-a.l)[0],kh=this.world.baseHeights.get(kiosk.id);for(let i=0;i<4;i++)this.face(this.panels,ke.p,ke.t,ke.n,i*ke.l/4+.2,(i+1)*ke.l/4-.2,kh+.2,kh+2.5,.08,i%2?0x879885:0x859391);}
    }
    prop(name,x,z,height,rotation=0){
      if(!this.assets.models.has(name))return;const obj=this.assets.clone(name,{height,rotation,position:[x,this.world.heightAt(x,z)+.08,z]});this.root.add(obj);return obj;
    }
    yards(){
      for(const num of [1,4,5]){
        const b=this.world.data.buildings.find(b=>b.housing&&b.housing.number===num),e=b.entryEdge,n=e.normal,t=[(e.q[0]-e.p[0])/Math.hypot(e.q[0]-e.p[0],e.q[1]-e.p[1]),(e.q[1]-e.p[1])/Math.hypot(e.q[0]-e.p[0],e.q[1]-e.p[1])],cx=(e.p[0]+e.q[0])/2+n[0]*13,cz=(e.p[1]+e.q[1])/2+n[1]*13;
        this.playground(cx,cz,t,n,num);
        for(const side of [-1,1]){this.prop('bench',cx+t[0]*8*side+n[0]*4,cz+t[1]*8*side+n[1]*4,.85,Math.atan2(-n[0],-n[1]));this.prop('trashcan',cx+t[0]*(8*side+1.4)+n[0]*4,cz+t[1]*(8*side+1.4)+n[1]*4,.75);}
      }
      const shop=this.world.data.buildings.find(b=>b.kind==='retail');this.prop('dumpster',shop.center[0]-20,shop.center[1]+28,1.15);
    }
    playground(x,z,t,n,number){
      // Municipal design references for yards 1, 4 and 5; installation/precise offsets remain unverified.
      const y=this.world.heightAt(x,z)+.12,rect=(u0,u1,v0,v1)=>this.rect(x,z,...t,...n,u0,u1,v0,v1);
      this.solid.prism(rect(-11,11,-3.6,3.6),y,.05,C(0xb5a67c),C(0xb5a67c));
      for(const u of [-3,3])for(const v of [-1.2,1.2])this.solid.prism(rect(u-.045,u+.045,v-.045,v+.045),y,2.35,C(0x8b9d6e),C(0x8b9d6e));
      this.solid.prism(rect(-3.1,3.1,-.04,.04),y+2.35,.09,C(0x879a6c),C(0x879a6c));
      for(const u of [-1.5,1.5]){
        for(const du of [-.25,.25])this.solid.prism(rect(u+du-.012,u+du+.012,-.012,.012),y+.46,1.88,C(0x6f776a),C(0x6f776a));
        this.solid.prism(rect(u-.35,u+.35,-.25,.25),y+.42,.08,C(0xa4a06b),C(0xa4a06b));
      }
      this.solid.prism(rect(7,9,-1,1),y,.22,C(0x9b5540),C(0xb4a77c));this.solid.prism(rect(7.15,8.85,-.85,.85),y+.22,.015,C(0xd2b684),C(0xd2b684));
      const a=[x-t[0]*8+n[0]*-.2,y+1.8,z-t[1]*8+n[1]*-.2],b=[x-t[0]*5+n[0]*-.2,y+.25,z-t[1]*5+n[1]*-.2],c=[b[0]+n[0]*.65,b[1],b[2]+n[1]*.65],d=[a[0]+n[0]*.65,a[1],a[2]+n[1]*.65];this.panels.quad(a,b,c,d,C(0x809c62));
      for(const u of [-8.1,-7.4])this.solid.prism(rect(u-.035,u+.035,-.25,-.18),y,1.8,C(0xa35e4f),C(0xa35e4f));
      for(let k=0;k<6;k++)this.solid.prism(rect(-8.1,-7.4,-.25,-.18),y+k*.29,.045,C(0xa35e4f),C(0xa35e4f));
    }
    update(focus){for(const label of this.labels)label.visible=label.position.distanceToSquared(focus)<210*210;}
  };
})(window.RUBEZH);
