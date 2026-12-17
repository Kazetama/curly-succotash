import * as THREE from 'three';

export const GRAPHICS_PRESETS = {
  low: {
    id: 'low',
    label: 'Ringan',
    icon: '⚡',
    description: 'Ramah PC/Laptop spek rendah & Intel HD (tanpa bayangan berat, shader ringan, resolusi 75%)',
    dpr: 0.75,
    antialias: false,
    shadows: false,
    directionalShadowSize: 512,
    flashlightShadow: false,
    simpleMaterials: true,
    useBumpMaps: false,
    lowResTextures: true,
    anisotropy: 1,
    extraLights: false,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1.0,
    noBackdropBlur: true,
  },
  medium: {
    id: 'medium',
    label: 'Sedang',
    icon: '⚖️',
    description: 'Seimbang antara visual & kelancaran (bayangan dasar, resolusi 100%)',
    dpr: [1, 1.15],
    antialias: false,
    shadows: 'basic',
    directionalShadowSize: 512,
    flashlightShadow: false,
    simpleMaterials: false,
    useBumpMaps: false,
    lowResTextures: false,
    anisotropy: 2,
    extraLights: true,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.0,
    noBackdropBlur: false,
  },
  high: {
    id: 'high',
    label: 'Tinggi',
    icon: '✨',
    description: 'Kualitas maksimal dengan bayangan halus, bump map & antialias',
    dpr: [1, 1.75],
    antialias: true,
    shadows: 'soft',
    directionalShadowSize: 1024,
    flashlightShadow: true,
    simpleMaterials: false,
    useBumpMaps: true,
    lowResTextures: false,
    anisotropy: 4,
    extraLights: true,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.0,
    noBackdropBlur: false,
  },
};

const STORAGE_KEY = 'kabut_graphics_preset_v1';

/**
 * Inspects WebGL renderer & device hardware to pick a safe default preset.
 */
export function detectHardwareProfile() {
  if (typeof window === 'undefined') {
    return { preset: 'low', rendererName: 'Unknown', autoDetectedLow: true };
  }

  let rendererName = '';
  let maxTexSize = 4096;

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl');

    if (gl) {
      maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      } else {
        rendererName = String(gl.getParameter(gl.RENDERER) || '');
      }
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      if (loseCtx) loseCtx.loseContext();
    } else {
      return { preset: 'low', rendererName: 'Software / No WebGL', autoDetectedLow: true };
    }
  } catch {
    return { preset: 'low', rendererName: 'Unknown', autoDetectedLow: true };
  }

  const r = rendererName.toLowerCase();
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;

  const isDedicatedGpu =
    r.includes('nvidia') ||
    r.includes('geforce') ||
    r.includes('radeon rx') ||
    r.includes('radeon pro') ||
    r.includes('apple m') ||
    r.includes('arc(') ||
    r.includes('rtx') ||
    r.includes('gtx');

  // Legacy integrated GPUs, software renderers, and low-end mobile GPUs
  const isLegacyOrWeakGpu =
    r.includes('swiftshader') ||
    r.includes('llvmpipe') ||
    r.includes('software') ||
    r.includes('microsoft basic') ||
    r.includes('gma') ||
    r.includes('mali-4') ||
    r.includes('mali-t') ||
    r.includes('adreno (tm) 3') ||
    r.includes('adreno (tm) 4') ||
    r.includes('powervr') ||
    (r.includes('intel') &&
      !r.includes('iris') &&
      !r.includes('uhd') &&
      !r.includes('arc') &&
      (r.includes('hd graphics') || r.includes('hd 2') || r.includes('hd 3') || r.includes('hd 4')));

  if (isLegacyOrWeakGpu || maxTexSize <= 2048 || (!isDedicatedGpu && (cores <= 4 || mem <= 4))) {
    return { preset: 'low', rendererName, autoDetectedLow: true };
  }

  if (isDedicatedGpu && cores >= 6) {
    return { preset: 'high', rendererName, autoDetectedLow: false };
  }

  return { preset: 'medium', rendererName, autoDetectedLow: false };
}

export function loadInitialQualityPreset() {
  const hw = detectHardwareProfile();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && GRAPHICS_PRESETS[saved]) {
      return {
        preset: saved,
        rendererName: hw.rendererName,
        autoDetectedLow: hw.autoDetectedLow,
        isSaved: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...hw, isSaved: false };
}

export function saveQualityPreset(presetId) {
  try {
    localStorage.setItem(STORAGE_KEY, presetId);
  } catch {
    // ignore storage errors
  }
}
