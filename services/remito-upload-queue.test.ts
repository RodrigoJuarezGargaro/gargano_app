import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRemitoUploadQueue } from './remito-upload-queue.ts';

const inmediato = async () => {};

test('encola dos remitos y los envía en orden sin bloquear el segundo', async () => {
  const orden: string[] = [];
  const vistos: string[][] = [];
  let soltarPrimero: (value: 'ok') => void = () => {};
  const queue = createRemitoUploadQueue({
    wait: inmediato,
    onChange: (snapshot) => {
      vistos.push(Object.keys(snapshot));
    },
  });

  const primero = queue.enqueue('remito-a', () => new Promise((resolve) => {
    orden.push('empieza-a');
    soltarPrimero = resolve;
  }));
  const segundo = queue.enqueue('remito-b', async () => {
    orden.push('empieza-b');
    return 'ok';
  });
  const repetido = queue.enqueue('remito-a', async () => 'ok');

  assert.equal(primero, true);
  assert.equal(segundo, true);
  assert.equal(repetido, false);
  assert.deepEqual(queue.snapshot(), { 'remito-a': 'enviando', 'remito-b': 'enviando' });

  await new Promise((resolve) => setTimeout(resolve, 0));
  soltarPrimero('ok');
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(orden, ['empieza-a', 'empieza-b']);
  assert.deepEqual(queue.snapshot(), {});
  assert.ok(vistos.some((claves) => claves.includes('remito-a') && claves.includes('remito-b')));
});

test('si falla la red reintenta y después marca la foto como enviada', async () => {
  const estados: string[] = [];
  let intentos = 0;
  const queue = createRemitoUploadQueue({
    maxAttempts: 3,
    wait: inmediato,
    onChange: (snapshot) => {
      if (snapshot['remito-a']) {
        estados.push(snapshot['remito-a']);
      }
    },
  });

  queue.enqueue('remito-a', async () => {
    intentos += 1;
    return intentos === 1 ? 'retry' : 'ok';
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(intentos, 2);
  assert.equal(estados.includes('reintentando'), true);
  assert.deepEqual(queue.snapshot(), {});
});

test('al agotar los reintentos avisa y libera el remito', async () => {
  const abandonados: string[] = [];
  let intentos = 0;
  const queue = createRemitoUploadQueue({
    maxAttempts: 2,
    wait: inmediato,
    onGiveUp: (key) => {
      abandonados.push(key);
    },
  });

  queue.enqueue('remito-a', async () => {
    intentos += 1;
    return 'retry';
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(intentos, 2);
  assert.deepEqual(abandonados, ['remito-a']);
  assert.deepEqual(queue.snapshot(), {});
});
