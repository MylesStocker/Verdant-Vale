'use strict';

// Small, authoritative registry for optional raster art. Declaring metadata has
// no browser side effects: Image objects are created lazily, once per id, only
// when a scene requests its bundle. Failed entries settle as errors so callers
// can use their code-drawn/portrait-free fallback without waiting forever.
const IMAGE_ASSET_REGISTRY = Object.freeze({
  // Debug preview only. Lély, then Esla. Each row starts with front, back,
  // right profile, then sixteen rightward walk frames. Soles at y=152.
  debug_shore_classic: Object.freeze({path:'assets/previews/Blood-Moon-Classic.png',
    use:'debug_animation',width:2432,height:320,frameWidth:128,frameHeight:160}),
  // Four debug-only six-pose sheets; crops exclude generated panel dividers.
  debug_pinky_promise_v2_a: Object.freeze({path:'assets/previews/sera-liora/pinky-promise-v2-a.png',
    use:'debug_animation',width:1586,height:992,frameWidth:524,frameHeight:491,
    frames:Object.freeze([2,499].flatMap(y=>[2,531,1059].map(x=>Object.freeze({x,y}))))}),
  debug_pinky_promise_v2_b: Object.freeze({path:'assets/previews/sera-liora/pinky-promise-v2-b.png',
    use:'debug_animation',width:1585,height:992,frameWidth:524,frameHeight:491,
    frames:Object.freeze([2,499].flatMap(y=>[2,531,1059].map(x=>Object.freeze({x,y}))))}),
  debug_pinky_promise_v2_c: Object.freeze({path:'assets/previews/sera-liora/pinky-promise-v2-c.png',
    use:'debug_animation',width:1586,height:992,frameWidth:524,frameHeight:491,
    frames:Object.freeze([2,499].flatMap(y=>[2,531,1059].map(x=>Object.freeze({x,y}))))}),
  debug_pinky_promise_v2_d: Object.freeze({path:'assets/previews/sera-liora/pinky-promise-v2-d.png',
    use:'debug_animation',width:1586,height:992,frameWidth:524,frameHeight:491,
    frames:Object.freeze([2,499].flatMap(y=>[2,531,1059].map(x=>Object.freeze({x,y}))))}),
  cutaway_bethany_breakfast_meal_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/breakfast-v1/seated-meal-v1.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_breakfast_promise_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/breakfast-v1/pinky-promise-v1.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_storeroom_flour_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/storeroom-flour-v1.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_storeroom_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/storeroom-v1.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_breakfast_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/breakfast-v1/terrace.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_breakfast_gate_open_v1: Object.freeze({path:'assets/backgrounds/cutaways/sera-liora/breakfast-v1/gate-open.png',use:'cutaway_background',width:512,height:480}),
  cutaway_bethany_keeper_v1: Object.freeze({path:'assets/sprites/cutaways/sera-liora/breakfast-v1/keeper-walk.png',use:'cutaway_depth_scene',width:384,height:576}),
  cutaway_buzzy_beetle_scene_v1: Object.freeze({path:'assets/sprites/cutaways/sera-liora/breakfast-v1/buzzy-beetle.png',use:'cutaway_depth_scene',width:384,height:128}),
  cutaway_bethany_courtyard_v1: Object.freeze({ path: 'assets/backgrounds/cutaways/sera-liora/courtyard-v1.png', use: 'cutaway_background', width: 512, height: 480 }),
  cutaway_liora_walk_courtyard_v1: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/courtyard-v1/liora-walk.png', use: 'cutaway_depth_scene', width: 384, height: 576 }),
  cutaway_sera_walk_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/sera-walk.png', use: 'cutaway_depth_scene', width: 384, height: 576 }),
  cutaway_liora_standing_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/liora-standing.png', use: 'cutaway_depth_scene', width: 128, height: 192 }),
  cutaway_liora_lying_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/liora-lying.png', use: 'cutaway_depth_scene', width: 192, height: 216 }),
  cutaway_liora_sitting_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/liora-sitting.png', use: 'cutaway_depth_scene', width: 192, height: 216 }),
  cutaway_left_bed_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/left-bed.png', use: 'cutaway_depth_scene', width: 512, height: 480 }),
  cutaway_right_bed_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/right-bed.png', use: 'cutaway_depth_scene', width: 512, height: 480 }),
  cutaway_right_cover_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/right-cover.png', use: 'cutaway_depth_scene', width: 512, height: 480 }),
  cutaway_right_bed_unmade_depth_v2: Object.freeze({ path: 'assets/sprites/cutaways/sera-liora/depth-v2/right-bed-unmade.png', use: 'cutaway_depth_scene', width: 512, height: 480 }),
  cutaway_bethany_guest_room_redraw_v1: Object.freeze({
    path: 'assets/backgrounds/cutaways/sera-liora/guest-room-redraw-v1-runtime.png',
    use: 'cutaway_background', width: 512, height: 480,
  }),
  cutaway_liora_bed_lying_under_covers_v1: Object.freeze({
    path: 'Art/generated/sera-liora/liora-bed-lying-under-covers-v1-patch.png',
    use: 'cutaway_bed_state_patch', width: 144, height: 264,
  }),
  cutaway_liora_bed_sitting_under_covers_v1: Object.freeze({
    path: 'Art/generated/sera-liora/liora-bed-sitting-under-covers-v1-patch.png',
    use: 'cutaway_bed_state_patch', width: 144, height: 264,
  }),
  cutaway_sera_neutral: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/sera-neutral-48x64.png',
    use: 'field_sprite', width: 48, height: 64,
    anchor: Object.freeze({ x: 24, y: 58 }),
  }),
  cutaway_liora_neutral: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/liora-neutral-48x64.png',
    use: 'field_sprite_later', width: 48, height: 64,
    anchor: Object.freeze({ x: 24, y: 58 }),
  }),
  cutaway_liora_asleep: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/liora-asleep-bed.png',
    use: 'bed_pose', width: 104, height: 41,
    anchor: Object.freeze({ x: 80, y: 21 }),
  }),
  cutaway_liora_sitting: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/liora-sitting-bed.png',
    use: 'bed_pose', width: 48, height: 57,
    anchor: Object.freeze({ x: 24, y: 52 }),
  }),
  cutaway_sera_close_standing: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/sera-standing.png',
    use: 'close_cutaway_pose', width: 96, height: 128,
    anchor: Object.freeze({ x: 48, y: 112 }),
  }),
  cutaway_sera_close_standing_fit_v2: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/sera-standing-fit-v2.png',
    use: 'close_cutaway_pose_fit_test', width: 112, height: 168,
    anchor: Object.freeze({ x: 56, y: 159 }),
  }),
  cutaway_sera_walk_cycle_v1: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/sera-walk-cycle-3x3-v1.png',
    use: 'close_cutaway_walk_sheet', width: 336, height: 504,
    frameWidth: 112, frameHeight: 168,
    anchor: Object.freeze({ x: 56, y: 164 }),
  }),
  cutaway_liora_close_standing_master_v1: Object.freeze({
    path: 'Art/generated/sera-liora/liora-standing-actor-master-v1.png',
    use: 'close_cutaway_pose_highres', width: 1024, height: 1536,
    displayWidth: 112, displayHeight: 168,
    anchor: Object.freeze({ x: 56, y: 163 }),
  }),
  cutaway_liora_close_asleep: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/liora-asleep.png',
    use: 'close_cutaway_pose', width: 120, height: 64,
    anchor: Object.freeze({ x: 86, y: 46 }),
  }),
  cutaway_liora_close_asleep_fit_v1: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/liora-asleep-fit-v1.png',
    use: 'close_cutaway_pose_fit_test', width: 160, height: 80,
    anchor: Object.freeze({ x: 126, y: 45 }),
  }),
  cutaway_liora_close_asleep_north_v1: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/liora-lying-north-v1.png',
    use: 'close_cutaway_pose_highres', width: 1024, height: 1535,
    displayWidth: 112, displayHeight: 168,
    anchor: Object.freeze({ x: 56, y: 159 }),
  }),
  cutaway_liora_close_sitting: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/liora-sitting.png',
    use: 'close_cutaway_pose', width: 80, height: 72,
    anchor: Object.freeze({ x: 40, y: 56 }),
  }),
  cutaway_liora_close_sitting_fit_v1: Object.freeze({
    path: 'assets/sprites/cutaways/sera-liora/close/liora-sitting-fit-v1.png',
    use: 'close_cutaway_pose_fit_test', width: 96, height: 112,
    anchor: Object.freeze({ x: 48, y: 90 }),
  }),
  cutaway_sera_portrait: Object.freeze({
    path: 'assets/portraits/cutaways/sera-liora/sera-neutral.png',
    use: 'dialogue_portrait', width: 80, height: 96,
  }),
  cutaway_liora_portrait: Object.freeze({
    path: 'assets/portraits/cutaways/sera-liora/liora-neutral.png',
    use: 'dialogue_portrait', width: 80, height: 96,
  }),
});

const IMAGE_ASSET_BUNDLES = Object.freeze({
  sera_liora_storeroom: Object.freeze(['cutaway_bethany_storeroom_v1','cutaway_bethany_storeroom_flour_v1']),
  sera_liora_breakfast: Object.freeze(['cutaway_bethany_breakfast_meal_v1','cutaway_bethany_breakfast_promise_v1','cutaway_bethany_breakfast_v1','cutaway_bethany_breakfast_gate_open_v1','cutaway_bethany_keeper_v1','cutaway_buzzy_beetle_scene_v1']),
  sera_liora_courtyard: Object.freeze(['cutaway_bethany_courtyard_v1', 'cutaway_liora_walk_courtyard_v1']),
  sera_liora_opening: Object.freeze([
    'cutaway_bethany_guest_room_redraw_v1',
    'cutaway_sera_walk_depth_v2',
    'cutaway_liora_standing_depth_v2',
    'cutaway_liora_lying_depth_v2',
    'cutaway_liora_sitting_depth_v2',
    'cutaway_left_bed_depth_v2',
    'cutaway_right_bed_depth_v2',
    'cutaway_right_cover_depth_v2',
    'cutaway_right_bed_unmade_depth_v2',
    'cutaway_sera_portrait',
    'cutaway_liora_portrait',
  ]),
});

const _imageAssetCache = Object.create(null);

function imageAssetRuntime(id) {
  if (!IMAGE_ASSET_REGISTRY[id]) return null;
  if (!_imageAssetCache[id]) {
    _imageAssetCache[id] = {
      status: 'idle', image: null, promise: null, error: null, createCount: 0,
    };
  }
  return _imageAssetCache[id];
}

function loadImageAsset(id, options) {
  const meta = IMAGE_ASSET_REGISTRY[id];
  // Explicit retry after a failed or timed-out load. Late callbacks from
  // the old attempt still reference its detached runtime.
  if (options?.retry === true && _imageAssetCache[id]?.status !== 'loaded') delete _imageAssetCache[id];
  const runtime = imageAssetRuntime(id);
  if (!meta || !runtime) return Promise.resolve(null);
  if (runtime.status === 'loaded' || runtime.status === 'error') return Promise.resolve(runtime);
  if (runtime.promise) return runtime.promise;

  runtime.status = 'loading';
  runtime.promise = new Promise(function(resolve) {
    if (typeof Image !== 'function') {
      runtime.status = 'error';
      runtime.error = new Error('Image constructor unavailable');
      resolve(runtime);
      return;
    }

    const image = new Image();
    runtime.createCount++;
    runtime.image = image;
    image.onload = function() {
      if (image.naturalWidth && image.naturalHeight &&
          (image.naturalWidth !== meta.width || image.naturalHeight !== meta.height)) {
        runtime.status = 'error';
        runtime.error = new Error('Unexpected dimensions for ' + id);
      } else {
        runtime.status = 'loaded';
      }
      resolve(runtime);
    };
    image.onerror = function() {
      runtime.status = 'error';
      runtime.error = new Error('Failed to load ' + meta.path);
      resolve(runtime);
    };
    image.src = meta.path;
  });
  return runtime.promise;
}

function preloadImageAssetBundle(bundleId) {
  const ids = IMAGE_ASSET_BUNDLES[bundleId] || [];
  return Promise.all(ids.map(loadImageAsset));
}

function imageAssetBundleSettled(bundleId) {
  const ids = IMAGE_ASSET_BUNDLES[bundleId] || [];
  return ids.every(function(id) {
    const runtime = imageAssetRuntime(id);
    return runtime && (runtime.status === 'loaded' || runtime.status === 'error');
  });
}

function loadedImageAsset(id) {
  const runtime = imageAssetRuntime(id);
  return runtime && runtime.status === 'loaded' ? runtime.image : null;
}

window.IMAGE_ASSET_REGISTRY = IMAGE_ASSET_REGISTRY;
window.IMAGE_ASSET_BUNDLES = IMAGE_ASSET_BUNDLES;
window.imageAssetRuntime = imageAssetRuntime;
window.loadImageAsset = loadImageAsset;
window.preloadImageAssetBundle = preloadImageAssetBundle;
window.imageAssetBundleSettled = imageAssetBundleSettled;
window.loadedImageAsset = loadedImageAsset;
