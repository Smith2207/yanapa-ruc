// Achica en el dispositivo la foto que elige la persona. Devuelve null si el archivo no es una imagen
import { AVISOS } from './datos';

export async function cuadrada(archivo, lado = 160) {
  try {
    const img = await createImageBitmap(archivo), m = Math.min(img.width, img.height), c = document.createElement('canvas');
    c.width = c.height = lado;
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
    return AVISOS.logo(c.toDataURL('image/jpeg', 0.82));
  } catch { return null; }
}
