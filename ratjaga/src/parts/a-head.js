/*
 * Ratjaga (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Every bun, patty, leaf and bubble is made in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-press (hero, build),
 * data-items (build), data-state / data-cook (fry) or data-min (clock).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, coarser patties and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial, MeshPhysicalMaterial, SplineCurve,
} from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
