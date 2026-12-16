import Button from './Button'

export default function IconButton({ icon: Icon, label, title = label, ...props }) {
  return (
    <Button aria-label={label} title={title} iconOnly {...props}>
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
    </Button>
  )
}
