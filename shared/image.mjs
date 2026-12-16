export const maxImageBytes = 8 * 1024 * 1024
export const maxImages = 9
export const maxTotalImageBytes = 10 * 1024 * 1024
export const imageCountError = `每条消息最多可添加 ${maxImages} 张图片。`
export const imageTotalSizeError = '每条消息的图片合计最大为 10 MiB。'
export const maxImageBase64 = 4 * Math.ceil(maxImageBytes / 3)
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
export const imageFormatError = '请选择有效的 JPG、PNG 或 WebP 图片。'
export const imageSizeError = '单张图片最大为 8 MiB。'

function imageType(header) {
  if (header.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP') return 'image/webp'
}

export function validatedImageBytes(url) {
  if (typeof url !== 'string') throw new Error(imageFormatError)
  if (url.length > maxImageBase64 + 32) throw new Error(imageSizeError)
  const prefix = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(url)
  if (!prefix) throw new Error(imageFormatError)
  const data = url.slice(prefix[0].length)
  if (data.length < 16 || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || /\s/.test(data)) {
    throw new Error(imageFormatError)
  }
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0
  const bytes = data.length / 4 * 3 - padding
  if (bytes > maxImageBytes) throw new Error(imageSizeError)
  if (imageType(atob(data.slice(0, 16))) !== prefix[1]) throw new Error(imageFormatError)
  return bytes
}
