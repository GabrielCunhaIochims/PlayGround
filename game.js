import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const canvas=document.getElementById('c'), scene=new THREE.Scene();
scene.background=new THREE.Color(0x090a10);scene.fog=new THREE.FogExp2(0x090a10,.018);
const camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.05,200);camera.position.set(0,2.1,10);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xbfcfff,0x27040a,.7));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(-8,20,10);sun.castShadow=true;scene.add(sun);
const mat=(c,e=0)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:e,roughness:.35,metalness:.15});
// arena
const floor=new THREE.Mesh(new THREE.PlaneGeometry(70,70),mat(0x171820,.03));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(70,35,0xff283c,0x30313b);grid.position.y=.012;scene.add(grid);
function block(x,y,z,w,h,d,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c,.05));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
for(let i=-30;i<=30;i+=10){block(i,1.5,-25,1,3,1,0x252631);block(i,3,-25,.6,.6,2,0xff283c)}
for(let i=-25;i<=25;i+=10){block(-25,1.5,i,1,3,1,0x252631);block(25,1.5,i,1,3,1,0x252631)}
block(0,.6,-5,6,1.2,6,0x30313d);block(-10,.8,-8,5,1.6,5,0x30313d);block(10,.8,-12,7,1.6,5,0x30313d);block(15,.5,5,5,1,5,0x30313d);block(-13,.5,8,6,1,4,0x30313d);
// red pillars
[[-20,-20],[20,-20],[-20,12],[20,12],[0,12]].forEach(([x,z])=>{block(x,3,z,1,6,1,0x771328);const beam=new THREE.Mesh(new THREE.TorusGeometry(1.4,.08,8,24),mat(0xff283c,.8));beam.position.set(x,5.8,z);beam.rotation.x=Math.PI/2;scene.add(beam)});
// gun
const gun=new THREE.Group();const barrel=new THREE.Mesh(new THREE.BoxGeometry(.28,.25,1.2),mat(0xe6e6e8));barrel.position.set(.48,-.42,-.8);gun.add(barrel);const accent=new THREE.Mesh(new THREE.BoxGeometry(.32,.06,.7),mat(0xff283c,.8));accent.position.set(.48,-.25,-.78);gun.add(accent);camera.add(gun);scene.add(camera);
let yaw=0,pitch=0,keys={},started=false,health=100,score=0,combo=1,styleTimer=0,shots=0,shake=0,grounded=true,dashTime=0;
const vel=new THREE.Vector3();
const enemies=[],bullets=[];
function enemy(x,z,boss=false){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.OctahedronGeometry(boss?2.2:1.15,0),mat(boss?0xff283c:0xe9e9ed,.45));body.castShadow=true;g.add(body);const eye=new THREE.Mesh(new THREE.BoxGeometry(boss?1.4:.65,.12,.12),mat(0xff283c,1));eye.position.z=.9;g.add(eye);g.position.set(x,boss?2.5:1.25,z);g.userData={hp:boss?12:3,boss,hit:0,fire:Math.random()*2};scene.add(g);enemies.push(g)}
for(let i=0;i<8;i++)enemy(-18+Math.random()*36,-18+Math.random()*22);
enemy(0,-20,true);
function bullet(pos,dir,enemyShot=false){const b=new THREE.Mesh(new THREE.SphereGeometry(enemyShot?.16:.09,6,6),mat(enemyShot?0xff283c:0xffcf50,2));b.position.copy(pos);b.userData={dir:dir.clone().normalize(),life:2,enemyShot};scene.add(b);bullets.push(b)}
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='ShiftLeft'||e.code==='ShiftRight')dashTime=.18});addEventListener('keyup',e=>keys[e.code]=false);
canvas.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=Math.max(-1.45,Math.min(1.45,pitch))}});
canvas.addEventListener('click',()=>{if(started&&document.pointerLockElement!==canvas)canvas.requestPointerLock()});
document.getElementById('begin').onclick=()=>{document.getElementById('start').classList.add('hide');started=true;canvas.requestPointerLock();spawnBurst()};
addEventListener('mousedown',e=>{if(started&&e.button===0)shoot()});
function shoot(){shots++;const pos=camera.position.clone(),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);bullet(pos.add(dir.clone().multiplyScalar(.8)),dir);shake=.08;styleTimer=2;gun.position.z=.12;setTimeout(()=>gun.position.z=0,50)}
function spawnBurst(){for(let i=0;i<12;i++){const d=new THREE.Vector3(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1).normalize();bullet(camera.position.clone().add(d),d)} }
// touch controls
const touch={};document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('touchstart',e=>{e.preventDefault();touch[k]=true});b.addEventListener('touchend',()=>touch[k]=false)});document.getElementById('shootBtn').addEventListener('touchstart',e=>{e.preventDefault();shoot()});
let last=performance.now();function tick(now){requestAnimationFrame(tick);const dt=Math.min((now-last)/1000,.033);last=now;if(started)update(dt);renderer.render(scene,camera)}requestAnimationFrame(tick);
function update(dt){Object.assign(keys,Object.fromEntries(Object.entries(touch).map(([k,v])=>[k,v])));
 camera.rotation.set(pitch,yaw,0,'YXZ');const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.length())move.normalize();const spd=dashTime>0?32:9;if(dashTime>0)dashTime-=dt;vel.x+=((move.x*spd)-vel.x)*Math.min(1,dt*12);vel.z+=((move.z*spd)-vel.z)*Math.min(1,dt*12);camera.position.addScaledVector(vel,dt);camera.position.x=Math.max(-23,Math.min(23,camera.position.x));camera.position.z=Math.max(-23,Math.min(23,camera.position.z));if(keys.Space&&camera.position.y<=2.12)vel.y=10;if(camera.position.y>2.11||vel.y>0){vel.y-=24*dt;camera.position.y+=vel.y*dt;if(camera.position.y<2.11){camera.position.y=2.11;vel.y=0}}if(shake>0){shake-=dt;camera.position.x+=(Math.random()-.5)*shake}
 enemies.forEach((e,i)=>{if(!e.parent)return;const to=camera.position.clone().sub(e.position);to.y=0;const dist=to.length();e.lookAt(camera.position.x,e.position.y,camera.position.z);e.position.addScaledVector(to.normalize(),dt*(e.userData.boss?2.2:1.1));e.userData.fire-=dt;if(e.userData.fire<0&&dist<22){e.userData.fire=e.userData.boss?.35:1.3+Math.random();bullet(e.position.clone(),to.normalize().multiply(new THREE.Vector3(1,0,1)),true)}e.rotation.y+=dt*2});
 bullets.forEach((b,bi)=>{b.position.addScaledVector(b.userData.dir,dt*(b.userData.enemyShot?13:55));b.userData.life-=dt;if(b.userData.life<0){scene.remove(b);bullets.splice(bi,1);return}if(b.userData.enemyShot){if(b.position.distanceTo(camera.position)<.7){health-=5;document.getElementById('damage').classList.add('flash');setTimeout(()=>document.getElementById('damage').classList.remove('flash'),80);bullets.splice(bi,1);scene.remove(b)}}else{enemies.forEach((e,ei)=>{if(b.position.distanceTo(e.position)<(e.userData.boss?2.5:1.35)){e.userData.hp--;combo=Math.min(9.9,combo+.25);score+=100*Math.ceil(combo);bullets.splice(bi,1);scene.remove(b);if(e.userData.hp<=0){scene.remove(e);enemies.splice(ei,1);spawnBurst();score+=e.userData.boss?5000:500}}})}});
 styleTimer-=dt;if(styleTimer<0)combo=Math.max(1,combo-dt*.4);document.getElementById('health').innerHTML=Math.max(0,health)+'<small>VITALS</small>';document.getElementById('combo').textContent=String(score).padStart(5,'0')+' + '+combo.toFixed(1)+'X';document.getElementById('style').textContent=combo>6?'APOCALYPTIC':combo>3?'BRUTAL':'CONTINUE';document.getElementById('rank').textContent=combo>7?'S':combo>5?'A':combo>3?'B':'C';if(health<=0){health=100;camera.position.set(0,2.1,10);score=0}if(enemies.length===0)document.getElementById('objective').textContent='ARENA CLEARED';}
