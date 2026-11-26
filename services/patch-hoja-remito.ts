export type RemitoImagenPatch = {
  empresa: string;
  tdoc: string;
  letra: string;
  sucur: string;
  numero: string;
  img_path?: string | null;
  img_archivo?: string | null;
  img_estado?: number | string | null;
  coordenadas?: string | null;
  ubicacion?: string | null;
};

const texto = (value: unknown) => String(value ?? '').trim();

const esElRemito = (det: Record<string, unknown>, patch: RemitoImagenPatch) =>
  texto(det.empresa) === texto(patch.empresa) &&
  texto(det.tdoc) === texto(patch.tdoc) &&
  texto(det.letra) === texto(patch.letra) &&
  texto(det.sucur) === texto(patch.sucur) &&
  texto(det.numero) === texto(patch.numero);

export function patchRemitoImagen<T>(hojas: T[], patch: RemitoImagenPatch): T[] {
  return hojas.map((ruta) => {
    const rutaObj = typeof ruta === 'object' && ruta !== null ? (ruta as Record<string, unknown>) : {};
    const detalles = Array.isArray(rutaObj.detalles) ? (rutaObj.detalles as Record<string, unknown>[]) : [];
    let cambio = false;
    const updatedDetalles = detalles.map((det) => {
      if (!esElRemito(det, patch)) {
        return det;
      }
      cambio = true;
      return {
        ...det,
        img_path: patch.img_path ?? det.img_path ?? null,
        img_archivo: patch.img_archivo ?? det.img_archivo ?? null,
        img_estado: patch.img_estado ?? 1,
        ...(patch.coordenadas !== undefined ? { coordenadas: patch.coordenadas } : {}),
        ...(patch.ubicacion !== undefined ? { ubicacion: patch.ubicacion } : {}),
      };
    });
    if (!cambio) {
      return ruta;
    }
    return { ...rutaObj, detalles: updatedDetalles } as T;
  });
}
