import Link from "next/link"
import {Button} from "@/components/ui/button"
import {Icon} from "@/components/ui/icon"

type EmptyStateProps = {
  title: string
  description?: string
  actionLabel?: string
  actionHref?: string
  iconName?: string
}

export function EmptyState({title, description, actionLabel, actionHref, iconName = "search"}: EmptyStateProps) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-xl text-center">
      <Icon name={iconName} size={40} className="text-outline mx-auto mb-md" />
      <p className="text-body-lg text-on-surface mb-md">{title}</p>
      {description ? <p className="text-body-md text-on-surface-variant mb-lg">{description}</p> : null}
      {actionLabel && actionHref ? (
        <Link href={actionHref}>
          <Button variant="primary">{actionLabel}</Button>
        </Link>
      ) : null}
    </div>
  )
}
