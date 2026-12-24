/*
 * Mabbugiri Coffee Growers' Cluster (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation (the hero words sit above it). Each element with a data-view
 * attribute is a "slot": every frame the renderer draws that slot's own small
 * scene into the slot's rectangle with a scissor viewport. The valley with
 * its sea of clouds, the shade garden, the coffee branch, the shared centre
 * and the lot of sacks are all built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-hour / data-hz (valley),
 * data-layer (garden), data-month (branch), data-step (centre) or
 * data-growers (lot).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer clouds and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-land.js src/parts/d-coffee.js src/parts/e-centre.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

