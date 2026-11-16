(function(){
  'use strict';
  window.addEventListener('load',()=>setTimeout(start,50));
  async function start(){
    try{
      if(!window.THREE||!window.RUBEZH_MAP||!window.RUBEZH_ASSETS)throw new Error('Распакуйте архив целиком и откройте game/index.html.');
      const R=window.RUBEZH,engine=new R.Engine(document.getElementById('scene')),input=new R.Input(engine.renderer.domElement),assets=new R.AssetBank();
      document.getElementById('load-text').textContent='Загружаю мебель, персонажа и деревья…';await assets.load();
      const world=new R.LocationWorld(window.RUBEZH_MAP,engine.scene),details=new R.SettlementDetails(world,assets),player=new R.Player(assets);engine.scene.add(player);
      const interiors=new R.InteriorSystem(world,details,assets,engine.scene),controls=new R.SurveyController(engine.camera,input,world,player,interiors),weather=new R.Weather(engine),vegetation=new R.Vegetation(world,assets,engine.renderer),sound=new R.AudioManager(),ui=new R.AtlasUI(engine,world,controls,sound);
      const app={engine,input,world,details,player,interiors,controls,weather,vegetation,sound,ui,assets,ready:false};app.fieldUI=new R.FieldUI(app);window.rubezh=app;app.game=new R.GameManager(app);await app.game.ready();app.ready=true;const village=world.data.buildings.find(b=>b.housing&&b.housing.number===4);controls.jump(village.center,420);controls.yaw=-.72;controls.pitch=.6;
      let then=performance.now(),fpsTime=then,frames=0,fps=60,lastUI=0,paused=false;
      document.addEventListener('visibilitychange',()=>{paused=document.hidden;then=performance.now();if(paused){sound.forest.pause();sound.lake.pause();app.game.fx.pause();}else if(sound.enabled){sound.forest.play().catch(()=>{});sound.lake.play().catch(()=>{});}});
      const render=now=>{
        requestAnimationFrame(render);if(paused||app.testingPause)return;const elapsed=Math.max(.001,(now-then)/1000),dt=Math.min(.1,elapsed);then=now;
        const halted=app.game.active&&app.game.paused;const steps=Math.min(6,Math.max(1,Math.ceil(dt/.025)));for(let i=0;i<steps;i++)controls.update(dt/steps);
        weather.update(halted?0:dt,controls);app.game.update(dt);vegetation.update(dt,controls.focus,engine.quality,Boolean(interiors.context));if(!halted)sound.movement(controls,dt);if(halted)sound.pause();else sound.update(world,interiors.context&&interiors.outdoor?interiors.outdoor.position:controls.focus,dt,Boolean(interiors.context));engine.render(controls.focus);
        frames++;if(now-fpsTime>700){fps=frames*1000/(now-fpsTime);frames=0;fpsTime=now;}if(now-lastUI>100){ui.update(fps);app.fieldUI.update();app.game.ui.update(.1);lastUI=now;}
      };
      requestAnimationFrame(render);const loader=document.getElementById('loader');loader.style.opacity=0;setTimeout(()=>loader.hidden=true,550);
    }catch(error){document.getElementById('loader').hidden=true;document.getElementById('fatal').hidden=false;document.getElementById('fatal-text').textContent=error.message;console.error(error);}
  }
})();
