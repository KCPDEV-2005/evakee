import * as THREE from 'three';

/**
 * Creates the shared brand environment, lights, tone mapping, and materials
 * used for both the Home evakee logo and the Contacts 3D envelope.
 */
export function setupBrandEnvironment(renderer, scene) {
  // 1. Tone mapping
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // 2. Custom Environment scene for PMREMGenerator (dark room #0a0a0a with reflective panels)
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a0a0a);

  // Big soft white panel on top
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topPanel.position.set(0, 10, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Two thin tall white strips left and right
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 18),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  leftStrip.position.set(-10, 0, 0);
  leftStrip.rotation.y = Math.PI / 2;
  envScene.add(leftStrip);

  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 18),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  rightStrip.position.set(10, 0, 0);
  rightStrip.rotation.y = -Math.PI / 2;
  envScene.add(rightStrip);

  // One large rim-light panel (--accent-rim) low and behind, fading to warm white
  const rimCss = getComputedStyle(document.documentElement).getPropertyValue('--accent-rim').trim() || '#DDE8A8';
  const rimColor = new THREE.Color(rimCss);
  const redPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshBasicMaterial({ color: rimColor, side: THREE.DoubleSide })
  );
  redPanel.position.set(0, -6, -10);
  envScene.add(redPanel);

  // One small bright white strip front-left
  const frontLeftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  frontLeftStrip.position.set(-5, 2, 7);
  frontLeftStrip.lookAt(0, 0, 0);
  envScene.add(frontLeftStrip);

  const pmremGen = new THREE.PMREMGenerator(renderer);
  pmremGen.compileEquirectangularShader();
  const envTexture = pmremGen.fromScene(envScene, 0.04).texture;
  scene.environment = envTexture;

  // 3. Shared Lights
  const dirLight1 = new THREE.DirectionalLight(0xfffdf8, 1.6);
  dirLight1.position.set(-5, 3, 4);
  scene.add(dirLight1);

  const dirLightRed = new THREE.DirectionalLight(rimColor, 1.8);
  dirLightRed.position.set(4, 1, -4);
  scene.add(dirLightRed);

  const dirLight3 = new THREE.DirectionalLight(0xfffdf8, 0.9);
  dirLight3.position.set(0, 6, 3);
  scene.add(dirLight3);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.08);
  scene.add(ambientLight);

  return {
    envTexture,
    pmremGen,
    dispose: () => {
      pmremGen.dispose();
      envTexture.dispose();
    },
  };
}

/**
 * Creates the brand silver chrome material
 */
export function createBrandMaterial(envTexture, isMobile = false) {
  if (isMobile) {
    return new THREE.MeshStandardMaterial({
      color: 0xc8ccd2,
      metalness: 1,
      roughness: 0.22,
      flatShading: false,
      envMap: envTexture,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: 0xc8ccd2,
    metalness: 1,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    flatShading: false,
    envMap: envTexture,
    envMapIntensity: 1.7,
    side: THREE.DoubleSide,
  });
}

