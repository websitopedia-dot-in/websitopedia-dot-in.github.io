/*
 * Nivasika Developers (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The apartment tower that rises floor by
 * floor, the tower crane, the three project models, the gated layout plan,
 * the furnished flat plans and the house key are all built in code; the
 * facades, signs and room labels are drawn on 2D canvases. There are no
 * image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-stage (hero), data-zone
 * (layout plan), data-unit (flat plans) or data-done (site visit key).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning and the loops; the scene then
 * redraws only on scroll, resize, drag or a button press.
 * Low-power devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry,
  Shape, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Box3, Color, MathUtils, Quaternion,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';

