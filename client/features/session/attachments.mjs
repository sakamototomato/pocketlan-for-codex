import {
  imageCountError,
  imageFormatError,
  imageSizeError,
  imageTotalSizeError,
  imageTypes,
  maxImageBytes,
  maxImages,
  maxTotalImageBytes,
} from '../../../shared/image.mjs'

export const emptyAttachments = { items: [], error: '' }

export function attachmentReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const items = [...state.items]
      let bytes = items.reduce((sum, item) => sum + item.file.size, 0)
      let error = ''
      for (const item of action.items) {
        const { file } = item
        let reason
        if (!file.size || !imageTypes.includes(file.type)) reason = imageFormatError
        else if (file.size > maxImageBytes) reason = imageSizeError
        else if (items.length >= maxImages) reason = imageCountError
        else if (bytes + file.size > maxTotalImageBytes) reason = imageTotalSizeError
        if (reason) {
          error ||= { file: file.name, reason }
          continue
        }
        items.push(item)
        bytes += file.size
      }
      return { items, error }
    }
    case 'ready':
      return {
        ...state,
        items: state.items.map((item) => (item.id === action.id ? { ...item, url: action.url } : item)),
      }
    case 'failed':
      if (!state.items.some((item) => item.id === action.id)) return state
      return { items: state.items.filter((item) => item.id !== action.id), error: action.error }
    case 'remove':
      return { items: state.items.filter((item) => !action.ids.includes(item.id)), error: '' }
    case 'clear':
      return emptyAttachments
    default:
      return state
  }
}
