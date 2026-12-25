/*
 * Bonakhet (sample brand) 4D scenes: 3D plus time (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the text.
 * Each element with a data-view attribute is a "slot": every frame the renderer
 * draws that slot's own scene into the slot's rectangle with a scissor viewport.
 * Everything is built in code. No image or model files.
 *
 * Time is a direction here, not a film:
 *   year  : one field 52 weeks long. Going forwards is going later.
 *           data-day (days since 1 August, may run past 364), data-up (0 walk, 1 from above)
 *   store : seven bamboo golas. data-day sets how full each one is, data-sel the chosen crop
 *   mat   : a cane mat that weaves itself. data-week 0 to 52, data-m the chosen member
 * The crop plan (window.BONA) is in ui.js, so the page and the scenes share one calendar.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer plants and ~30 fps.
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
  Plane, MeshStandardMaterial, MeshBasicMaterial, MeshDepthMaterial, RGBADepthPacking, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial, QuadraticBezierCurve3, InstancedBufferGeometry,
  DataTexture, RGBAFormat, LinearFilter, Quaternion, Matrix4,
} from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

