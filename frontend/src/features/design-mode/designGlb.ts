import { Box3, Group, LoadingManager, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ModelAsset, PortOffsets, Triple } from './catalog';
import { isPort } from './pipeConnections';

export function modelPlacementOffset(model: Object3D): Triple {
  const bounds = new Box3().setFromObject(model);
  const center = bounds.getCenter(new Vector3());
  return [-center.x, -bounds.min.y, -center.z];
}

export function readModelPorts(model: Group): PortOffsets {
  const offsets: PortOffsets = {};
  const placement = new Vector3(...modelPlacementOffset(model));
  model.traverse(node => {
    const name = (node.userData.name ?? node.name);
    if (typeof name !== 'string' || !/^PORT_/i.test(name)) return;
    const port = name.slice(5).toLowerCase();
    if (!isPort(port) || offsets[port]) return;
    const point = node.getWorldPosition(new Vector3()).add(placement);
    if (point.toArray().every(Number.isFinite)) offsets[port] = point.toArray();
  });
  return offsets;
}
import { maxProjectBytes, readProject, writeProject, type DesignData } from './designProject';

export const maxGlbBytes = 100_000_000;
const parsedModels = new Map<string, Promise<Group>>();
const maxCachedModels = 2;

function cacheModel(id: string, model: Promise<Group>) {
  parsedModels.delete(id);
  parsedModels.set(id, model);
  if (parsedModels.size > maxCachedModels) {
    const oldest = parsedModels.keys().next().value;
    if (oldest !== undefined) parsedModels.delete(oldest);
  }
}

function withModelStore<T>(mode: IDBTransactionMode, requestFor: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('faabric.design-models', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('glb');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('glb', mode);
        tx.onabort = () => { db.close(); reject(tx.error ?? new Error('GLB storage interrupted')); };
        const request = requestFor(tx.objectStore('glb'));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

async function modelBlob(id: string): Promise<Blob> {
  const blob: unknown = await withModelStore('readonly', store => store.get(id));
  if (!(blob instanceof Blob)) throw new Error('Missing GLB asset');
  return blob;
}

async function parseGlb(blob: Blob): Promise<Group> {
  if (blob.size < 20 || blob.size > maxGlbBytes) throw new Error('Invalid GLB size');
  const data = await blob.arrayBuffer();
  const header = new DataView(data);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength) throw new Error('Expected GLB version 2');

  const manager = new LoadingManager().setURLModifier(url => {
    if (!url.startsWith('blob:') && !url.startsWith('data:')) throw new Error('External resources are not supported');
    return url;
  });
  const { scene } = await new GLTFLoader(manager).parseAsync(data, '');
  if (new Box3().setFromObject(scene).isEmpty()) throw new Error('GLB contains no geometry');
  return scene;
}

async function saveModel(blob: Blob, name: string): Promise<ModelAsset> {
  const model = await parseGlb(blob);
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  await withModelStore('readwrite', store => store.put(blob, id));
  cacheModel(id, Promise.resolve(model));
  return { id, name: name.trim().slice(0, 180) || 'Model.glb' };
}

export async function importGlb(file: File) {
  if (!/\.glb$/i.test(file.name)) return Promise.reject(new Error('Expected a .glb file'));
  const asset = await saveModel(file, file.name);
  return { asset, portOffsets: readModelPorts(await loadDesignModel(asset.id)) };
}

export function loadDesignModel(id: string): Promise<Group> {
  const cached = parsedModels.get(id);
  if (cached) {
    cacheModel(id, cached);
    return cached;
  }
  const pending = modelBlob(id).then(parseGlb);
  cacheModel(id, pending);
  pending.catch(() => { if (parsedModels.get(id) === pending) parsedModels.delete(id); });
  return pending;
}

export async function exportGlb(content: Group): Promise<ArrayBuffer> {
  let unavailable = false;
  content.traverse(object => { if (object.userData.glbUnavailable) unavailable = true; });
  if (unavailable) throw new Error('Design models have not finished loading');
  const scene = new Group();
  scene.name = content.name;
  for (const object of content.children) {
    if (!object.userData.excludeFromGlb) scene.add(clone(object));
  }
  const helpers: typeof scene.children = [];
  scene.traverse(object => { if (object.userData.excludeFromGlb) helpers.push(object); });
  helpers.forEach(object => object.removeFromParent());
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const result = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true });
  if (!(result instanceof ArrayBuffer)) throw new Error('GLB export failed');
  return result;
}

export async function writePortableDesign(design: DesignData): Promise<string> {
  const ids = new Set(design.items.flatMap(item => item.modelAsset ? [item.modelAsset.id] : []));
  if (ids.size === 0) return writeProject(design);
  const assets: Record<string, string> = {};
  let encodedSize = 0;
  for (const id of ids) {
    const blob = await modelBlob(id);
    encodedSize += Math.ceil(blob.size / 3) * 4;
    if (encodedSize > maxProjectBytes) throw new Error('Design is too large');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
    assets[id] = btoa(chunks.join(''));
  }
  const json = JSON.stringify({ format: 'faabric-design', version: 5, ...design, assets });
  if (new Blob([json]).size > maxProjectBytes) throw new Error('Design is too large');
  return json;
}

export async function readPortableDesign(text: string): Promise<DesignData> {
  const design = readProject(text);
  if (!design.items.some(item => item.modelAsset)) return design;
  const { assets } = JSON.parse(text) as { assets?: Record<string, unknown> };
  const copiedModels = new Map<string, ModelAsset>();
  for (const item of design.items) {
    const asset = item.modelAsset;
    if (!asset || copiedModels.has(asset.id)) continue;
    const encoded: unknown = assets?.[asset.id];
    if (typeof encoded !== 'string' || encoded.length > Math.ceil(maxGlbBytes / 3) * 4) {
      throw new Error('Invalid or missing embedded GLB');
    }
    const data = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    copiedModels.set(asset.id, await saveModel(new Blob([data]), asset.name));
  }
  return { ...design, items: design.items.map(item => item.modelAsset
    ? { ...item, modelAsset: copiedModels.get(item.modelAsset.id) ?? item.modelAsset }
    : item) };
}
