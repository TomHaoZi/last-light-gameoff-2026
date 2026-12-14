import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

// A pending URL in Three's FileLoader can absorb a retry. Bound both the
// transfer and decode and keep each caller's retry policy independent.
export async function loadCreatureModel(file, { retry = false, timeout = 30000 } = {}) {
  const url = new URL('./assets/creature/' + file + '.glb', import.meta.url);
  const controller = new AbortController();
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Creature model request timed out: ' + file));
    }, timeout);
  });
  async function decode() {
    const response = await fetch(url.href, { signal: controller.signal, cache: retry ? 'reload' : 'default' });
    if (!response.ok) throw new Error('Creature model HTTP ' + response.status + ': ' + file);
    return loader.parseAsync(await response.arrayBuffer(), new URL('./', url).href);
  }
  try {
    return await Promise.race([decode(), expired]);
  } finally {
    clearTimeout(timer);
  }
}
