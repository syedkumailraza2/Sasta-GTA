/**
 * Babylon.js features the game uses implicitly (methods Babylon attaches to Scene/Mesh only when their module is
 * imported). The game imports every class from its own module (e.g. "@babylonjs/core/Meshes/mesh") instead of the
 * "@babylonjs/core" barrel, so the bundle only carries what's used (~half the size). If a Babylon method suddenly
 * "is not a function" at runtime, its feature module belongs here.
 */
import "@babylonjs/core/Collisions/collisionCoordinator"; // mesh.moveWithCollisions
import "@babylonjs/core/Culling/ray"; // scene.pickWithRay, camera.getForwardRay
import "@babylonjs/core/Animations/animatable"; // AnimationGroup playback
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"; // shadow maps
import "@babylonjs/core/Particles/particleSystemComponent"; // blood particles
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent"; // bloom/FXAA pipeline
