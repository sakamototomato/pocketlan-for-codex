export function itemText(item) {
  return [item?.text, item?.detail].filter(Boolean).join('\n')
}
