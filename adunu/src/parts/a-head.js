/*
 * Adunu (sample brand) 4D scenes: 3D plus time (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the text
 * and the calendar. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own scene into the slot's rectangle
 * with a scissor viewport. Everything is built in code. No image or model files.
 *
 * Every scene is a pure function of time, so it can run forwards or backwards.
 * ui.js owns the clocks and sends 'viewchange' after it changes one:
 *   data-day   farm, soil : days since 1 June, 0 to 364 (the calendar dock)
 *   data-hour  soil       : hour of the day, 5 to 20
 *   data-d, data-visit  spot : day 0 to 14, and the day someone looks (or 99)
 *   data-h     trip       : hours since midnight on picking day, 5.5 to 59
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows and ~30 fps.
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
} from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

