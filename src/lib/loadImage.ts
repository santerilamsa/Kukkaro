/** Kuvan avaus selaimessa: createImageBitmap, varana img-elementti ja HEIC-muunnos. */

/**
 * Avaa kuvan. Ensin createImageBitmap (EXIF-kierto huomioiden); jos selain ei onnistu
 * (esim. tietty tiedostomuoto tai asetus), varana tavallinen img-elementti.
 */
export async function loadImage(file: File) {
  try {
    return await openImage(file)
  } catch (err) {
    // Chrome/Edge eivät avaa iPhonen HEIC-kuvia: muunnetaan JPEG:ksi selaimessa.
    // Kirjasto (yli 3 Mt) ladataan vain, jos tiedosto voi olla HEIC.
    const maybeHeic = !file.type || /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
    if (!maybeHeic) throw err
    const { isHeic, heicTo } = await import('heic-to/csp')
    if (!(await isHeic(file))) throw err
    const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 })
    return openImage(new File([jpeg], 'kuva.jpg', { type: 'image/jpeg' }))
  }
}

async function openImage(file: File) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { image: bmp as CanvasImageSource, width: bmp.width, height: bmp.height, close: () => bmp.close() }
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return { image: img as CanvasImageSource, width: img.naturalWidth, height: img.naturalHeight, close: () => {} }
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

