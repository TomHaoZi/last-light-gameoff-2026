// In a release the original Three loader lives beside this adapter. A host
// may forbid WebAssembly. Use the matching local JavaScript decoder then.
import { GLTFLoader as Loader } from './GLTFLoader.js';

async function openDecoder() {
  try {
    const { MeshoptDecoder } = await import('./meshopt.js');
    if (MeshoptDecoder.supported) {
      await MeshoptDecoder.ready;
      return MeshoptDecoder;
    }
  } catch {
    /* The host's content policy can reject WebAssembly. */
  }
  return (await import('./meshopt-reference.js')).MeshoptDecoder;
}
const decoder = openDecoder();
const shared = {
  supported: true,
  async decodeGltfBufferAsync(...args) {
    return (await decoder).decodeGltfBufferAsync(...args);
  }
};

export class GLTFLoader extends Loader {
  constructor(manager) {
    super(manager);
    this.setMeshoptDecoder(shared);
  }
}
