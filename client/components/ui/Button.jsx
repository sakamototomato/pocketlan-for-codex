const variants = {
  primary: 'btn-primary',
  secondary: 'border-base-300 bg-base-100 text-base-content hover:border-primary hover:bg-base-200',
  ghost: 'btn-ghost',
}

export default function Button({
  variant = 'secondary',
  type = 'button',
  iconOnly = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      className={`btn min-h-11 h-auto shrink-0 ${iconOnly ? 'w-11 p-0' : 'px-3 py-2 sm:px-4'} ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
