import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { materialTextures } from '../client/hd2d/mattex';

describe('materialTextures (batch 19 step 1b)', () => {
  it('finds the texture in every slot, not only map', () => {
    const map = new THREE.Texture(), alphaMap = new THREE.Texture(), emissiveMap = new THREE.Texture(), normalMap = new THREE.Texture();
    const got = materialTextures(new THREE.MeshStandardMaterial({ map, alphaMap, emissiveMap, normalMap }));
    expect(new Set(got)).toEqual(new Set([map, alphaMap, emissiveMap, normalMap]));
  });
  it('gives nothing for a plain material', () => {
    expect(materialTextures(new THREE.MeshBasicMaterial({ color: '#fff' }))).toEqual([]);
  });
});
