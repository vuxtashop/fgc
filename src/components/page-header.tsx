import { cn } from "@/lib/utils"

type PageHeaderProps = {
  title: string
  description?: string
  children?: React.ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  children,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn("mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between", className)}
    >
      <div className="space-y-1">
        <h1 className="font-headline text-3xl font-bold tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground">{description}</p>
        )}
      </div>
      {children && <div className="flex shrink-0 gap-2">{children}</div>}
    </div>
  )
}
