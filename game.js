import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = id => document.getElementById(id);
const canvas = $('game');
const weapons = [
  ['VIGIL .45','PISTOLA','pistol',12,38,260,1100,.055,0],['KITE 9','PISTOLA','pistol',15,29,170,1050,.075,500],['MORROW 10','PISTOLA','pistol',10,56,390,1200,.045,650],['CINDER .38','PISTOLA','pistol',6,86,520,1450,.025,800],['SWIFT-7','PISTOLA','pistol',21,24,115,1250,.09,750],
  ['RAVEN 5.56','FUZIL DE ASSALTO','ar',30,33,115,1450,.045,1200],['MANTA 762','FUZIL DE ASSALTO','ar',25,48,175,1550,.055,1500],['VECTOR-12','FUZIL DE ASSALTO','ar',36,26,82,1650,.08,1650],['BRAVO CARBINE','FUZIL DE ASSALTO','ar',24,44,145,1400,.035,1450],['ASHEN AK','FUZIL DE ASSALTO','ar',30,38,130,1500,.06,1750],
  ['LONGSHOT M4','PRECISÃO','sniper',5,180,760,1900,.008,1800],['WRAITH 50','PRECISÃO','sniper',4,280,980,2200,.004,2200],['GLASSMAKER','PRECISÃO','sniper',8,135,600,2100,.012,2050],['BREACHER 12','ESCOPETA','shotgun',8,25,570,1700,.34,1300],['THUNDER-6','ESCOPETA','shotgun',6,32,730,1950,.28,1650]
].map((w,i)=>({name:w[0],type:w[1],kind:w[2],mag:w[3],damage:w[4],rate:w[5],reload:w[6],spread:w[7],price:w[8],id:i}));

const maps = {
  substation:{title:'SUBESTAÇÃO 09',floor:'#4d5544',wall:'#32382f',accent:'#d7d17c',fog:0xdde3b3,obstacles:[[3,1,8,2],[13,2,7,3],[23,1,8,3],[5,15,8,3],[16,16,7,3],[26,15,8,3],[11,9,3,5],[21,9,3,5]]},
  harbor:{title:'PORTO FANTASMA',floor:'#394746',wall:'#263536',accent:'#76bfc1',fog:0x93aaa6,obstacles:[[3,2,9,3],[14,2,6,4],[23,3,8,3],[4,16,9,3],[15,16,7,4],[25,16,9,3],[9,10,5,2],[20,10,5,2]]}
};

let mapKey='substation', map=maps.substation, mode='menu', scene, camera, renderer, clock=new THREE.Clock();
let player={x:15,z:10,yaw:-Math.PI/2,pitch:-0.08,hp:100,armor:0,speed:5.2,invuln:0};
let obstacles=[], enemies=[], drops=[], particles=[], weaponMesh, muzzleLight;
let round=0,kills=0,points=500,spawnLeft=0,spawnTimer=0,intermission=0,gameTime=0;
let current=0,ammo=12,reserve=60,reloading=false,reloadEnd=0,fireAt=0,meleeAt=0;
let keys={},mobile={x:0,y:0,fire:false,sprint:false}, isPointerLocked=false;

function notify(text){const el=$('toast');el.textContent=text;el.classList.add('show');clearTimeout(notify.t);notify.t=setTimeout(()=>el.classList.remove('show'),2200)}
function updateHud(){if(!$('round'))return;$('round').textContent=String(round).padStart(2,'0');$('enemies-left').textContent=`${enemies.length+spawnLeft} HOSTIS`;$('points').textContent=points.toLocaleString('pt-BR');$('kills').textContent=kills;$('health-text').textContent=Math.ceil(player.hp);$('health-fill').style.width=`${player.hp}%`;$('armor-fill').style.width=`${player.armor}%`;let w=weapons[current];$('weapon-type').textContent=w.type;$('weapon-name').textContent=w.name;$('weapon-icon').textContent=w.kind==='shotgun'?'≋':w.kind==='sniper'?'⊣':'⌁';$('ammo').textContent=ammo;$('reserve').textContent=reserve;$('weapon-slot').textContent=String(current+1).padStart(2,'0');$('reload-state').textContent=reloading?'RECARREGANDO':'';$('objective-text').textContent=enemies.length+spawnLeft?`Elimine os hostis (${enemies.length+spawnLeft})`:'Setor seguro'}

function initThree(){
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2(map.fog,.018);
  camera=new THREE.PerspectiveCamera(74,1,.1,100);camera.rotation.order='YXZ';
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xdce5bd,.48,.38));
  const sun=new THREE.DirectionalLight(0xffefbd,2.4);sun.position.set(-12,24,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xeef5d5,0x171d18,2.0));
  resize();window.addEventListener('resize',resize);
}

function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()}

function buildWorld(){
  scene.clear();scene.fog=new THREE.FogExp2(map.fog,.018);
  scene.add(new THREE.HemisphereLight(0xeef5d5,0x171d18,2.0));
  const sun=new THREE.DirectionalLight(0xffefbd,2.4);sun.position.set(-12,24,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;scene.add(sun);
  const playerLamp=new THREE.PointLight(0xf1e7a9,3.2,18,1.4);playerLamp.position.set(16,3.2,10);scene.add(playerLamp);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(34,22),new THREE.MeshStandardMaterial({color:map.floor,roughness:.92}));floor.rotation.x=-Math.PI/2;floor.position.set(17,0,11);floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(34,34,0xaeb39a,0x6d7464);grid.position.set(17,.012,11);grid.material.opacity=.16;grid.material.transparent=true;scene.add(grid);
  obstacles=[];
  for(const o of map.obstacles){const [x,z,w,d]=o;const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,2.8,d),new THREE.MeshStandardMaterial({color:map.wall,roughness:.75,metalness:.12}));mesh.position.set(x,1.4,z);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);obstacles.push({x,z,w,d,mesh})}
  for(const edge of [[17,-.5,34,1],[17,22.5,34,1],[-.5,11,1,22],[34.5,11,1,22]]){const [x,z,w,d]=edge;const wall=new THREE.Mesh(new THREE.BoxGeometry(w,4,d),new THREE.MeshStandardMaterial({color:map.wall}));wall.position.set(x,2,z);wall.castShadow=wall.receiveShadow=true;scene.add(wall);obstacles.push({x,z,w,d,mesh:wall})}
  for(let i=0;i<18;i++){const lamp=new THREE.PointLight(mapKey==='substation'?0xffcc78:0x83c8c7,i%3===0?1.4:.7,8);lamp.position.set(2+(i*5.1)%30,3.5,2+(i*7.3)%18);scene.add(lamp);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),new THREE.MeshBasicMaterial({color:0xfff1b0}));bulb.position.copy(lamp.position);scene.add(bulb)}
  buildWeapon();
}

function buildWeapon(){if(weaponMesh)camera.remove(weaponMesh);if(muzzleLight)camera.remove(muzzleLight);weaponMesh=new THREE.Group();const w=weapons[current];const body=new THREE.Mesh(new THREE.BoxGeometry(w.kind==='sniper'?1.15:.72,.18,.22),new THREE.MeshStandardMaterial({color:0x252b27,metalness:.65,roughness:.32}));body.position.set(.46,-.38,-.82);weaponMesh.add(body);const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,w.kind==='sniper'?1.25:.65,10),new THREE.MeshStandardMaterial({color:0x151915,metalness:.8,roughness:.25}));barrel.rotation.x=Math.PI/2;barrel.position.set(.46,-.33,-1.35);weaponMesh.add(barrel);muzzleLight=new THREE.PointLight(0xffcf76,0,4);muzzleLight.position.set(.46,-.33,-1.72);camera.add(muzzleLight);camera.add(weaponMesh);scene.add(camera)}

function blocked(x,z,r=.38){if(x<.5||z<.5||x>33.5||z>21.5)return true;return obstacles.some(o=>x+r>o.x-o.w/2&&x-r<o.x+o.w/2&&z+r>o.z-o.d/2&&z-r<o.z+o.d/2)}

function setupRun(){map=maps[mapKey];enemies=[];drops=[];particles=[];round=0;kills=0;points=500;spawnLeft=0;player={x:16,z:10,yaw:-Math.PI/2,pitch:-0.08,hp:100,armor:0,speed:5.2,invuln:0};current=Number(document.querySelector('.weapon-card.selected')?.dataset.weapon||0);ammo=weapons[current].mag;reserve=weapons[current].mag*5;reloading=false;mode='playing';buildWorld();$('hud').classList.remove('hidden');$('menu').classList.add('hidden');$('arsenal').classList.add('hidden');$('pause-screen').classList.add('hidden');$('game-over').classList.add('hidden');$('crosshair').classList.remove('hidden');$('map-name').textContent=map.title;if(!('ontouchstart'in window))canvas.requestPointerLock?.();$('mobile-controls').classList.toggle('hidden',!('ontouchstart'in window));startWave()}

function startWave(){round++;spawnLeft=5+round*3;spawnTimer=.5;intermission=0;notify(`ONDA ${String(round).padStart(2,'0')} — HOSTIS DETECTADOS`);updateHud()}

function spawnEnemy(){const side=Math.floor(Math.random()*4);let x=side===0?1:side===1?33:2+Math.random()*30,z=side===2?1:side===3?21:2+Math.random()*18;for(let i=0;i<12&&blocked(x,z,.55);i++){x=2+Math.random()*30;z=2+Math.random()*18}const brute=round>=4&&Math.random()<.18;const group=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(brute?.55:.38,brute?1.1:.75,4,8),new THREE.MeshStandardMaterial({color:brute?0x686651:0x65785e,roughness:.85}));body.position.y=brute?1.15:.85;body.castShadow=true;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(brute?.38:.28,10,8),new THREE.MeshStandardMaterial({color:0x98a089,roughness:.9}));head.position.y=brute?1.9:1.52;head.castShadow=true;group.add(head);group.position.set(x,0,z);scene.add(group);const hp=(brute?180:75)+round*12;enemies.push({x,z,group,hp,maxHp:hp,speed:(brute?1.25:1.55)+Math.min(round*.05,.6),brute,attack:0,hit:0})}

function reload(){const w=weapons[current];if(reloading||ammo===w.mag||reserve<=0||mode!=='playing')return;reloading=true;reloadEnd=gameTime+w.reload/1000;updateHud()}
function finishReload(){const w=weapons[current],need=w.mag-ammo,n=Math.min(need,reserve);ammo+=n;reserve-=n;reloading=false;updateHud()}
function melee(){if(mode!=='playing'||gameTime<meleeAt)return;meleeAt=gameTime+.7;for(const e of [...enemies]){const dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz);if(d<1.8){damageEnemy(e,120)}}}
function shoot(){const w=weapons[current];if(mode!=='playing'||reloading||gameTime<fireAt)return;if(ammo<=0){reload();return}ammo--;fireAt=gameTime+w.rate/1000;updateHud();if(muzzleLight)muzzleLight.intensity=5;setTimeout(()=>{if(muzzleLight)muzzleLight.intensity=0},45);const raycaster=new THREE.Raycaster();raycaster.setFromCamera(new THREE.Vector2(0,0),camera);raycaster.intersectObjects(enemies.map(e=>e.group),true);const hits=raycaster.intersectObjects(enemies.map(e=>e.group),true)[0];if(hits){let target=enemies.find(e=>e.group===hits.object.parent||e.group===hits.object);if(target)damageEnemy(target,w.damage)}else{for(const p of [0,1,2])particles.push({mesh:null,life:.08})}}

function damageEnemy(e,damage){e.hp-=damage;e.hit=.12;if(e.hp<=0){scene.remove(e.group);enemies.splice(enemies.indexOf(e),1);kills++;points+=100;if(Math.random()<.12)drops.push(createDrop(e.x,e.z,'ammo'));if(Math.random()<.06)drops.push(createDrop(e.x,e.z,'med'));updateHud()}}
function createDrop(x,z,type){const mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.28,0),new THREE.MeshBasicMaterial({color:type==='med'?0xf1844c:0xd8f36a}));mesh.position.set(x,.45,z);scene.add(mesh);return{x,z,type,mesh,life:14}}
function hurt(amount){if(player.invuln>0)return;const absorbed=Math.min(player.armor,amount*.65);player.armor-=absorbed;player.hp-=amount-absorbed;player.invuln=.55;if(player.hp<=0){player.hp=0;mode='over';document.exitPointerLock?.();$('run-summary').textContent=`Você resistiu até a onda ${round} e eliminou ${kills} hostis.`;$('game-over').classList.remove('hidden');$('crosshair').classList.add('hidden');$('mobile-controls').classList.add('hidden')}updateHud()}

function interact(){if(mode!=='playing')return;notify('NENHUMA OPÇÃO DISPONÍVEL — SETOR LIMPO')}

function update(dt){if(mode!=='playing')return;gameTime+=dt;player.invuln=Math.max(0,player.invuln-dt);
  if(reloading&&gameTime>=reloadEnd)finishReload();
  if(intermission>0){intermission-=dt;if(intermission<=0)startWave()}else if(spawnLeft>0){spawnTimer-=dt;if(spawnTimer<=0){spawnEnemy();spawnLeft--;spawnTimer=Math.max(.28,.95-round*.035)}}else if(enemies.length===0){intermission=4;points+=150;notify('SETOR LIMPO · +150 CRÉDITOS');spawnLeft=-1;updateHud()}
  let mx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+mobile.x,mz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+mobile.y;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}const sprint=keys.shift||mobile.sprint,speed=player.speed*(sprint?1.45:1)*dt;const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);let dx=(mx*cos-mz*sin)*speed,dz=(mx*sin+mz*cos)*speed;if(!blocked(player.x+dx,player.z))player.x+=dx;if(!blocked(player.x,player.z+dz))player.z+=dz;
  camera.position.set(player.x,1.65,player.z);camera.rotation.set(player.pitch,player.yaw,0);
  for(const e of [...enemies]){e.hit=Math.max(0,e.hit-dt);const dx=player.x-e.x,dz=player.z-e.z,d=Math.hypot(dx,dz)||1;if(d>1.05){let vx=dx/d,vz=dz/d,nx=e.x+vx*e.speed*dt,nz=e.z+vz*e.speed*dt;if(!blocked(nx,e.z,.5))e.x=nx;if(!blocked(e.x,nz,.5))e.z=nz;e.group.lookAt(player.x,e.group.position.y,player.z)}else{e.attack-=dt;if(e.attack<=0){hurt(e.brute?20:12);e.attack=e.brute?1.05:.82}}e.group.position.set(e.x,e.group.position.y,e.z)}
  for(const d of [...drops]){d.life-=dt;d.mesh.rotation.y+=dt*2;if(d.life<=0){scene.remove(d.mesh);drops.splice(drops.indexOf(d),1)}else if(Math.hypot(d.x-player.x,d.z-player.z)<.9){scene.remove(d.mesh);drops.splice(drops.indexOf(d),1);if(d.type==='med')player.hp=Math.min(100,player.hp+30);else reserve+=weapons[current].mag*3;notify(d.type==='med'?'KIT MÉDICO · +30 VITALIDADE':'MUNIÇÃO RECOLHIDA');updateHud()}}
  if(player.hp<100&&gameTime>0){}updateHud();if(mobile.fire)shoot();
}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);update(dt);if(renderer&&scene&&camera)renderer.render(scene,camera)}

function setWeapon(i){if(i<0||i>=weapons.length)return;if(i!==0&&i!==current&&points<weapons[i].price){notify(`CRÉDITOS INSUFICIENTES — ${weapons[i].price} NECESSÁRIOS`);return}if(i!==current){current=i;ammo=weapons[i].mag;reserve=Math.max(reserve,weapons[i].mag*3);reloading=false;buildWeapon();notify(`${weapons[i].name} SELECIONADA`);updateHud()}}

const categories=[['PISTOLAS','pistol'],['FUZIS DE ASSALTO','ar'],['PRECISÃO','sniper'],['ESCOPETAS','shotgun']];const root=$('weapon-categories');for(const [title,kind] of categories){const col=document.createElement('div');col.className='weapon-category';col.innerHTML=`<div class="category-title">${title}</div>`;weapons.forEach((w,i)=>{if(w.kind!==kind)return;const card=document.createElement('button');card.className='weapon-card'+(i===0?' selected':'');card.dataset.weapon=i;card.innerHTML=`<b>${w.name}</b><div class="weapon-stats"><span>${w.mag} MUNIÇÕES</span><span>${w.price?`${w.price} CR`:'PADRÃO'}</span></div><div class="weapon-select">✓ SELECIONADA</div>`;card.onclick=()=>{document.querySelectorAll('.weapon-card').forEach(c=>c.classList.remove('selected'));card.classList.add('selected')};col.appendChild(card)});root.appendChild(col)}
document.querySelectorAll('.map-option').forEach(b=>b.onclick=()=>{document.querySelectorAll('.map-option').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');mapKey=b.dataset.map;map=maps[mapKey]});
$('deploy').onclick=setupRun;$('arsenal-deploy').onclick=setupRun;$('arsenal-open').onclick=()=>{$('menu').classList.add('hidden');$('arsenal').classList.remove('hidden')};$('arsenal-close').onclick=()=>{$('arsenal').classList.add('hidden');$('menu').classList.remove('hidden')};
function pause(){if(mode==='playing'){mode='paused';document.exitPointerLock?.();$('pause-screen').classList.remove('hidden')}else if(mode==='paused'){mode='playing';$('pause-screen').classList.add('hidden');canvas.requestPointerLock?.()}}$('pause-btn').onclick=pause;$('resume').onclick=pause;$('quit').onclick=()=>{mode='menu';$('pause-screen').classList.add('hidden');$('hud').classList.add('hidden');$('crosshair').classList.add('hidden');$('mobile-controls').classList.add('hidden');$('menu').classList.remove('hidden')};$('restart').onclick=setupRun;$('back-menu').onclick=()=>{$('game-over').classList.add('hidden');$('hud').classList.add('hidden');$('menu').classList.remove('hidden');mode='menu'};
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(e.repeat)return;if(k==='r')reload();if(k==='f')interact();if(k===' '||k==='e')melee();if(k==='escape'||k==='p')pause();if(/^[1-5]$/.test(k))setWeapon(Number(k)-1)});window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener('click',()=>{if(mode==='playing'&&!isPointerLocked&&!('ontouchstart'in window))canvas.requestPointerLock?.()});canvas.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('pointerlockchange',()=>isPointerLocked=document.pointerLockElement===canvas);document.addEventListener('mousemove',e=>{if(isPointerLocked&&mode==='playing'){player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0022;player.pitch=Math.max(-1.35,Math.min(1.35,player.pitch))}});canvas.addEventListener('mousedown',e=>{if(e.button===0&&mode==='playing')shoot()});
$('mobile-reload').onclick=reload;$('mobile-melee').onclick=melee;const fire=$('mobile-fire');fire.addEventListener('pointerdown',e=>{e.preventDefault();mobile.fire=true});window.addEventListener('pointerup',()=>mobile.fire=false);$('mobile-sprint').addEventListener('pointerdown',()=>mobile.sprint=true);window.addEventListener('pointerup',()=>mobile.sprint=false);const stick=$('joystick'),knob=stick.querySelector('.joy-knob');let stickId=null;function joyMove(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),m=Math.hypot(dx,dy),max=38;let x=dx,y=dy;if(m>max){x*=max/m;y*=max/m}mobile.x=x/max;mobile.y=-y/max;knob.style.left=`calc(50% + ${x}px)`;knob.style.top=`calc(50% + ${y}px)`}stick.addEventListener('pointerdown',e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);joyMove(e)});stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)joyMove(e)});const resetJoy=()=>{stickId=null;mobile.x=mobile.y=0;knob.style.left=knob.style.top='50%'};stick.addEventListener('pointerup',resetJoy);stick.addEventListener('pointercancel',resetJoy);
let lookId=null,lastLook={x:0,y:0};canvas.addEventListener('touchstart',e=>{if(e.touches.length&&mode==='playing'){let t=e.touches[0];if(t.clientX>innerWidth*.35){lookId=t.identifier;lastLook={x:t.clientX,y:t.clientY}}}} ,{passive:true});canvas.addEventListener('touchmove',e=>{for(const t of e.touches){if(t.identifier===lookId){player.yaw-= (t.clientX-lastLook.x)*.004;player.pitch-= (t.clientY-lastLook.y)*.004;player.pitch=Math.max(-1.35,Math.min(1.35,player.pitch));lastLook={x:t.clientX,y:t.clientY}}}},{passive:true});canvas.addEventListener('touchend',e=>{for(const t of e.changedTouches)if(t.identifier===lookId)lookId=null},{passive:true});

initThree();buildWorld();animate();
