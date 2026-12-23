/*
 * Mrudika Estates (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The gated plot layout by the canal with
 * its homes, lease block and park, the row of plots on a 40 ft road, the
 * warehouse, showroom and office for lease and the survey peg are all built
 * in code; plot numbers, boards and the flag are drawn on 2D canvases. There
 * are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-mode (hero), data-plot /
 * data-face (plots), data-space (lease) or data-done (peg).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning and the loops; the scene then
 * redraws only on scroll, resize, drag or a button press.
 * Low-power devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, EdgesGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, Path, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Quaternion,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';

