import assert from 'node:assert/strict';
import { test } from 'node:test';
import { patchRemitoImagen } from './patch-hoja-remito.ts';

test('actualiza solo el remito guardado y deja el resto de la hoja igual', () => {
  const hojas = [
    {
      hruta_d: 249278,
      detalles: [
        {
          empresa: ' 10 ',
          tdoc: 'R',
          letra: 'R',
          sucur: '2',
          numero: '47532',
          cliente: 'MAYCAR',
          img_estado: null,
        },
        {
          empresa: '10',
          tdoc: 'R',
          letra: 'R',
          sucur: '2',
          numero: '47533',
          cliente: 'OTRO',
          img_estado: null,
        },
      ],
    },
    {
      hruta_d: 249279,
      detalles: [
        {
          empresa: '10',
          tdoc: 'R',
          letra: 'R',
          sucur: '1',
          numero: '100',
          cliente: 'SIN CAMBIO',
        },
      ],
    },
  ];

  const actualizadas = patchRemitoImagen(hojas, {
    empresa: '10',
    tdoc: 'R',
    letra: 'R',
    sucur: '2',
    numero: '47532',
    img_path: 'https://gargano.com.ar/IMGRM/10/',
    img_archivo: 'foto.pdf',
    img_estado: 1,
    coordenadas: '{"latitude":-34.6,"longitude":-58.4}',
  });

  const tocado = actualizadas[0].detalles[0];
  const vecino = actualizadas[0].detalles[1];
  const otraHoja = actualizadas[1].detalles[0];

  assert.equal(tocado.img_estado, 1);
  assert.equal(tocado.img_archivo, 'foto.pdf');
  assert.equal(tocado.cliente, 'MAYCAR');
  assert.equal(tocado.coordenadas, '{"latitude":-34.6,"longitude":-58.4}');
  assert.equal(vecino.img_estado, null);
  assert.equal(vecino.cliente, 'OTRO');
  assert.equal(otraHoja.cliente, 'SIN CAMBIO');
  assert.equal(hojas[0].detalles[0].img_estado, null);
});
