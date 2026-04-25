import imageCompression from 'browser-image-compression'

export async function compressImage(file: File): Promise<File> {
  const options = {
    maxSizeMB: 0.5, // Max 500KB
    maxWidthOrHeight: 1920, // Max resolution
    useWebWorker: true,
    fileType: 'image/jpeg' as const,
  }

  try {
    const compressed = await imageCompression(file, options)
    return compressed
  } catch {
    // If compression fails, return original
    return file
  }
}
