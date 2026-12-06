
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const game = document.querySelector('#game');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db8c0);
scene.fog = new THREE.Fog(0x9db8c0, 30, 110);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 200
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
game.appendChild(renderer.domElement);

// Lumières
scene.add(new THREE.HemisphereLight(0xffffff, 0x526044, 2));

const sun = new THREE.DirectionalLight(0xffdfad, 2.5);
sun.position.set(-20, 35, 15);
sun.castShadow = true;
scene.add(sun);

// Sol
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x527b43 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Arbres
function createTree(x, z) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.2, .3, 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x69452d })
  );

  trunk.position.set(x, 1, z);
  trunk.castShadow = true;
  scene.add(trunk);

  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(1.3, 3.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x28583b })
  );

  leaves.position.set(x, 3.3, z);
  leaves.castShadow = true;
  scene.add(leaves);
}

for (let i = 0; i < 100; i++) {
  const x = (Math.random() - .5) * 90;
  const z = -Math.random() * 100;
  createTree(x, z);
}

// Ichoru : chargement du véritable modèle 3D
const player = new THREE.Group();
scene.add(player);

const loader = new GLTFLoader();

loader.load(
  'player/ichoru.glb',
  (gltf) => {
    const character = gltf.scene;
    character.rotation.x = -Math.PI / 2;
    character.scale.setScalar(1);
    player.add(character);
    player.position.y = 0;
  },
  undefined,
  () => {
    console.warn('Modèle Ichoru introuvable : ajoute player/ichoru.glb');
  }
);

// Commandes tactiles
let moveX = 0;
let moveY = 0;
let yaw = 0;
let pitch = 0.15;
let jumping = false;
let jumpSpeed = 0;

const joystick = document.querySelector('#joystick');
const stick = document.querySelector('#stick');

if (joystick && stick) {
  let joyId = null;

  function moveJoystick(e) {
    const rect = joystick.getBoundingClientRect();
    let x = e.clientX - (rect.left + rect.width / 2);
    let y = e.clientY - (rect.top + rect.height / 2);

    const max = rect.width * .35;
    const length = Math.hypot(x, y);

    if (length > max) {
      x *= max / length;
      y *= max / length;
    }

    moveX = x / max;
    moveY = y / max;
    stick.style.transform = `translate(${x}px, ${y}px)`;
  }

  joystick.addEventListener('pointerdown', e => {
    joyId = e.pointerId;
    joystick.setPointerCapture(joyId);
    moveJoystick(e);
  });

  joystick.addEventListener('pointermove', e => {
    if (e.pointerId === joyId) moveJoystick(e);
  });

  function stopJoystick(e) {
    if (e.pointerId !== joyId) return;
    joyId = null;
    moveX = 0;
    moveY = 0;
    stick.style.transform = 'translate(0,0)';
  }

  joystick.addEventListener('pointerup', stopJoystick);
  joystick.addEventListener('pointercancel', stopJoystick);
}

// Caméra : glisser sur l'écran pour regarder
let lookId = null;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener('pointerdown', e => {
  if (e.clientX > innerWidth * .35) {
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture(lookId);
  }
});

renderer.domElement.addEventListener('pointermove', e => {
  if (e.pointerId !== lookId) return;

  yaw -= (e.clientX - lastX) * .006;
  pitch += (e.clientY - lastY) * .004;

  pitch = THREE.MathUtils.clamp(pitch, -.3, .7);

  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener('pointerup', () => lookId = null);
renderer.domElement.addEventListener('pointercancel', () => lookId = null);

// Boutons
document.querySelector('#jump')?.addEventListener('pointerdown', () => {
  if (!jumping) {
    jumping = true;
    jumpSpeed = 7;
  }
});

document.querySelector('#shoot')?.addEventListener('pointerdown', () => {
  console.log('Ichoru tire une flèche !');
});

document.querySelector('#attack')?.addEventListener('pointerdown', () => {
  console.log('Ichoru attaque !');
});

// Boucle du jeu
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), .04);

  const forward = new THREE.Vector3(
    -Math.sin(yaw), 0, -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  const direction = forward.multiplyScalar(-moveY)
    .add(right.multiplyScalar(moveX));

  if (direction.lengthSq() > .01) {
    direction.normalize();
    player.position.addScaledVector(direction, 5 * dt);
    player.rotation.y = Math.atan2(direction.x, direction.z);
  }

  if (jumping) {
    player.position.y += jumpSpeed * dt;
    jumpSpeed -= 18 * dt;

    if (player.position.y <= 0) {
      player.position.y = 0;
      jumping = false;
    }
  }

  const target = new THREE.Vector3(
    player.position.x,
    player.position.y + 1.5,
    player.position.z
  );

  const distance = 7;
  const desiredCamera = new THREE.Vector3(
    target.x + Math.sin(yaw) * distance,
    target.y + 2 + pitch * 3,
    target.z + Math.cos(yaw) * distance
  );

  camera.position.lerp(desiredCamera, .12);
  camera.lookAt(target);

  renderer.render(scene, camera);
}

camera.position.set(0, 4, 9);
animate();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
