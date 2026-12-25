/*
 * Aarpaar (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Everything is made in code. No image or model files.
 *
 * The X-ray pictures are worked out, not painted. See c-xray.js: every closed
 * shape adds the distance a ray travels inside it, times how strongly its
 * material stops X-rays, and the film is white where the total is high.
 *
 * ui.js sends 'viewchange' after it changes data-turn / data-win (pot),
 * data-turn (hand), data-off (chest), data-tear (calendar) or the data-* of
 * the envelope, and 'take' (with a canvas) when a picture is taken.
 *
 * Fallbacks: no WebGL 2, no float targets, or a lost context, keeps the flat
 * SVG drawings in each slot. Reduced motion stops the loops. Low-power devices
 * get pixel ratio 1, no antialiasing, no shadows and ~30 fps.
 *
 * Build: see README.md.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry,
  Float32BufferAttribute, InstancedBufferAttribute, LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  BoxGeometry, TorusGeometry, CircleGeometry, CatmullRomCurve3, Shape, Path, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Matrix4, Box3, Color, MathUtils, Fog, PCFShadowMap,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, ShadowMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight, NeutralToneMapping,
  WebGLRenderTarget, HalfFloatType, LinearFilter, CustomBlending, AddEquation, OneFactor,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
