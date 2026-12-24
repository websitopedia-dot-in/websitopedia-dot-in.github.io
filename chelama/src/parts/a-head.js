/*
 * Chelama Drinking Water (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own small scene into the slot's rectangle
 * with a scissor viewport. The dry river under the granite hills, the cut
 * through the ground, the cleaning column, the turntable of places and the
 * 20 litre jar are all built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-rain (river), data-p
 * (ground), data-off (clean), data-place / data-jars (places) or
 * data-look / data-pour (jar).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer stones and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

