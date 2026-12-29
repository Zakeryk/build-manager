import * as THREE from 'three'
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js'
import { STLLoader } from './vendor/addons/loaders/STLLoader.js'
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js'

export async function view(stage, url) {
  let model
  if (/\.stl$/i.test(url)) {
    const geo = await new STLLoader().loadAsync(url)
    geo.computeVertexNormals()
    model = new THREE.Group().add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xb4c0c6, metalness: .3, roughness: .5 })))
    model.rotation.x = -Math.PI / 2 // CAD files are Z-up
  } else model = (await new GLTFLoader().loadAsync(url)).scene

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new THREE.Scene().add(model, new THREE.HemisphereLight(0xffffff, 0x64727a, 2.2))
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(2, 4, 3); scene.add(sun)
  const box = new THREE.Box3().setFromObject(model), mid = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 1
  const camera = new THREE.PerspectiveCamera(35, 1, r / 100, r * 100)
  camera.position.copy(mid).add(new THREE.Vector3(1, .7, 1.4).normalize().multiplyScalar(r * 3.6))
  const controls = new OrbitControls(camera, renderer.domElement); controls.target.copy(mid)
  const draw = () => renderer.render(scene, camera)
  controls.addEventListener('change', draw)
  const resize = new ResizeObserver(() => {
    if (!stage.clientWidth || !stage.clientHeight) return
    renderer.setSize(stage.clientWidth, stage.clientHeight, false)
    camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix(); draw()
  })
  stage.append(renderer.domElement); controls.update(); resize.observe(stage)
  return {
    snap: () => new Promise(ok => { draw(); renderer.domElement.toBlob(ok, 'image/png') }),
    close() { resize.disconnect(); controls.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove() },
  }
}
