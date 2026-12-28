'use client'

import Image from 'next/image'
import Link from 'next/link'
import { User } from 'lucide-react'

interface AvatarProps {
  id?: string
  src?: string
  alt?: string
  name?: string
  size?: 'receipt' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  /** Optional URL to wrap the avatar in a link. Route targets are caller-supplied, never baked in. */
  linkHref?: string
  className?: string
}

/**
 * Guard against garbage-but-truthy image values ("null", "undefined", empty).
 * next/image throws at render time when src is not a valid URL, so any value
 * that cannot be used as an image source is treated as "no image".
 */
function isUsableImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const v = value.trim()
  if (v === '' || v === 'null' || v === 'undefined') return false
  if (v.startsWith('/') || v.startsWith('//') || v.startsWith('data:') || v.startsWith('blob:')) return true
  try {
    new URL(v)
    return true
  } catch {
    return false
  }
}

const sizeMap = {
  receipt: {
    container: 'w-3.5 h-3.5',
    icon: 'h-2 w-2',
    img: 14,
  },
  xs: {
    container: 'w-8 h-8',
    icon: 'h-4 w-4',
    img: 32,
  },
  sm: {
    container: 'w-10 h-10',
    icon: 'h-5 w-5',
    img: 40,
  },
  md: {
    container: 'w-24 h-24',
    icon: 'h-10 w-10',
    img: 96,
  },
  lg: {
    container: 'w-32 h-32',
    icon: 'h-14 w-14',
    img: 128,
  },
  xl: {
    container: 'w-40 h-40',
    icon: 'h-16 w-16',
    img: 160,
  },
}

export function Avatar({
  id,
  src,
  alt = 'Avatar',
  name = '',
  size = 'sm',
  linkHref,
  className = '',
  children,
}: AvatarProps & { children?: React.ReactNode }) {
  const conf = (sizeMap as any)[size] || sizeMap.sm
  const safeSrc = isUsableImageUrl(src) ? src : undefined

  // If children are provided (shadcn/ui style), render them
  if (children) {
    return (
      <div
        className={`avatar-container relative ${conf.container} overflow-hidden rounded-full border-2 border-white shadow-md ${className}`}
      >
        {children}
      </div>
    )
  }

  const avatarContent = (
    <div
      className={`avatar-container relative ${conf.container} overflow-hidden rounded-full border-2 border-white shadow-md ${className}`}
    >
      {safeSrc ? (
        <Image
          src={safeSrc}
          alt={alt || name || 'Avatar'}
          width={conf.img}
          height={conf.img}
          className="object-cover rounded-full"
          style={{ aspectRatio: '1 / 1' }}
          unoptimized={safeSrc.startsWith('/api/avatar/') || safeSrc.includes('res.cloudinary.com')}
          placeholder="blur"
          blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88f8fAARNAf/5H5H6AAAAAElFTkSuQmCC"
        />
      ) : (
        <div className="avatar-placeholder w-full h-full bg-muted flex items-center justify-center rounded-full">
          {name && name.length > 0 && name !== 'You' ? (
            <span className="text-lg font-semibold text-muted-foreground uppercase">
              {name.charAt(0)}
            </span>
          ) : (
            <User className={`${conf.icon} text-muted-foreground`} />
          )}
        </div>
      )}
    </div>
  )

  if (linkHref) {
    return (
      <Link
        href={linkHref}
        className="avatar-link block hover:opacity-90 transition-opacity"
      >
        {avatarContent}
      </Link>
    )
  }

  return avatarContent
}

export function AvatarImage({
  src,
  alt = 'Avatar',
  className,
  ...props
}: Omit<React.ComponentPropsWithoutRef<typeof Image>, 'src' | 'alt'> & {
  src?: string | null
  alt?: string
}) {
  if (!src) return null
  return (
    <Image
      src={src}
      alt={alt}
      className={`aspect-square h-full w-full object-cover ${className || ''}`}
      fill
      sizes="100px"
      {...props}
    />
  )
}

export function AvatarFallback({ children }: { children: React.ReactNode }) {
  return <span>{children}</span>
}
