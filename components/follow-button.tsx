'use client'

import { useState, useCallback, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { UserPlus, UserMinus, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

interface FollowButtonProps {
  entityId: string | number
  targetType: 'user' | 'book' | 'author' | 'publisher' | 'group'
  /** Prop-driven: follow state is owned by the container (Convex data layer). */
  isFollowing: boolean
  /** Prop-driven: container calls the Convex follow/unfollow mutation. */
  onToggle: () => void | Promise<void>
  /** Whether the follow status is still loading from the data layer. */
  isStatusLoading?: boolean
  entityName?: string
  className?: string
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  showIcon?: boolean
  showText?: boolean
  disabled?: boolean
  onFollowChange?: () => void
}

// UUID validation function
const isValidUUID = (uuid: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(uuid)
}

export function FollowButton({
  entityId,
  targetType,
  isFollowing: isFollowingState,
  onToggle,
  isStatusLoading = false,
  entityName,
  className = '',
  variant = 'default',
  size = 'default',
  showIcon = true,
  showText = true,
  disabled = false,
  onFollowChange,
}: FollowButtonProps) {
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false)
  const { toast } = useToast()

  // Check if entityId is valid
  const isValidEntityId = useMemo(() => {
    if (typeof entityId === 'number') return true
    if (typeof entityId === 'string') {
      // Skip validation for special cases like "current-user"
      if (entityId === 'current-user') return false
      return isValidUUID(entityId)
    }
    return false
  }, [entityId])

  const handleFollowToggle = useCallback(async () => {
    if (isActionLoading || disabled || !targetType || !isValidEntityId) return

    setIsActionLoading(true)

    try {
      const wasFollowing = isFollowingState
      await onToggle()

      // Call onFollowChange callback if provided
      onFollowChange?.()

      // Create personalized toast message based on the action we just took
      let description: string
      if (entityName) {
        // Personalized message with entity name
        const entityTypeLabel =
          targetType === 'book'
            ? 'book'
            : targetType === 'author'
              ? 'author'
              : targetType === 'publisher'
                ? 'publisher'
                : targetType === 'group'
                  ? 'group'
                  : targetType === 'user'
                    ? 'user'
                    : targetType

        description = wasFollowing
          ? `You are no longer following the ${entityTypeLabel}: ${entityName}`
          : `You are now following the ${entityTypeLabel}: ${entityName}`
      } else {
        // Generic message when entity name is not provided
        description = wasFollowing
          ? `You are no longer following this ${targetType}`
          : `You are now following this ${targetType}`
      }

      toast({
        title: wasFollowing ? 'Unfollowed' : 'Followed',
        description,
      })
    } catch (error) {
      console.error('Error toggling follow:', error)
      toast({
        title: 'Error',
        description: 'Failed to update follow status',
        variant: 'destructive',
      })
    } finally {
      setIsActionLoading(false)
    }
  }, [
    entityId,
    targetType,
    isFollowingState,
    isActionLoading,
    disabled,
    isValidEntityId,
    toast,
    onFollowChange,
    onToggle,
  ])

  // Memoize button text and icon to prevent unnecessary re-renders
  const { buttonText, ButtonIcon } = useMemo(
    () => ({
      buttonText: isFollowingState ? 'Unfollow' : 'Follow',
      ButtonIcon: isFollowingState ? UserMinus : UserPlus,
    }),
    [isFollowingState]
  )

  // Don't render when targetType is undefined or entityId is invalid.
  // Auth gating ("only show when logged in") is owned by the container that renders this button.
  if (!targetType || !isValidEntityId) {
    return null
  }

  // Show a more subtle loading state with skeleton effect
  if (isStatusLoading) {
    return (
      <Button
        variant={variant}
        size={size}
        className={`${className} animate-pulse bg-gray-200 text-gray-400 border-gray-200 hover:bg-gray-200 hover:text-gray-400 transition-all duration-200`}
        disabled={true}
      >
        {showIcon && <div className="h-4 w-4 mr-2 bg-gray-300 rounded-sm animate-pulse" />}
        {showText && <div className="bg-gray-300 h-4 w-12 rounded-sm animate-pulse" />}
      </Button>
    )
  }

  // Data attributes for overflow detection hook
  const buttonDataAttrs = {
    'data-button-label': buttonText,
    'data-button-variant': variant,
    'data-button-has-icon': showIcon ? 'true' : 'false',
  }

  // If icon-only mode, wrap in tooltip
  if (!showText && showIcon) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={variant}
              size={size === 'sm' ? 'icon' : size}
              className={`${className} transition-all duration-200 h-9 w-9`}
              onClick={handleFollowToggle}
              disabled={disabled || isActionLoading}
              {...buttonDataAttrs}
            >
              {isActionLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ButtonIcon className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{buttonText}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={`${className} transition-all duration-200`}
      onClick={handleFollowToggle}
      disabled={disabled || isActionLoading}
      {...buttonDataAttrs}
    >
      {isActionLoading ? (
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
      ) : showIcon ? (
        <ButtonIcon className="h-4 w-4 mr-2" />
      ) : null}
      {showText && buttonText}
    </Button>
  )
}
