'use client'

/**
 * PageBanner - A reusable carousel banner component
 *
 * Example usage:
 *
 * ```tsx
 * // Basic usage - automatically fetches 4 random images from Convex
 * <PageBanner />
 *
 * // Custom slides (only if needed)
 * <PageBanner
 *   slides={[
 *     { imageUrl: "/banner1.jpg", altText: "Banner 1", title: "First slide" },
 *     { imageUrl: "/banner2.jpg", altText: "Banner 2", title: "Second slide" }
 *   ]}
 * />
 *
 * // Custom aspect ratio (default is 7:2)
 * <PageBanner aspectRatio="aspect-[16/9]" />
 *
 * // Other customization options
 * <PageBanner
 *   aspectRatio="aspect-[4/1]"
 *   autoplaySpeed={3000}
 *   showControls={false}
 *   className="rounded-lg"
 * />
 * ```
 */

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface BannerSlide {
  imageUrl: string
  altText: string
  title?: string
  subtitle?: string
}

interface PageBannerProps {
  slides?: BannerSlide[]
  autoplaySpeed?: number
  aspectRatio?: string
  className?: string
  showControls?: boolean
  showIndicators?: boolean
  /**
   * Controls whether the banner is displayed
   * Default: false (hidden)
   * Set to true to enable the banner
   */
  enabled?: boolean
}

// Provide fallback images in case no data is available
function getFallbackImages(count = 4): BannerSlide[] {
  return Array.from({ length: count }, (_, i) => ({
    imageUrl: '/placeholder.svg',
    altText: `Book Cover ${i + 1}`,
  }))
}

export function PageBanner({
  slides: customSlides,
  autoplaySpeed = 5000,
  aspectRatio = 'aspect-[7/2]',
  className = '',
  showControls = true,
  showIndicators = true,
  enabled = false,
}: PageBannerProps) {
  // Early return if banner is disabled
  if (!enabled) {
    return null
  }

  const [currentSlide, setCurrentSlide] = useState(0)
  const [slides, setSlides] = useState<BannerSlide[]>([])
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Fetch banner images from Convex
  const photos = useQuery(api.queries.photos.listPhotos, { limit: 50 })

  // Minimum swipe distance (in px)
  const minSwipeDistance = 50

  // Touch handlers for mobile swipe
  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return

    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe) {
      goToNext()
    } else if (isRightSwipe) {
      goToPrev()
    }
  }

  // Load slides (either custom or from Convex)
  useEffect(() => {
    const loadSlides = async () => {
      if (customSlides && customSlides.length > 0) {
        setSlides(customSlides)
        setIsLoading(false)
        return
      }

      setIsLoading(true)

      if (photos && photos.length > 0) {
        const shuffled = [...photos].sort(() => 0.5 - Math.random())
        const selected = shuffled.slice(0, 4)
        setSlides(
          selected.map((p: any) => ({
            imageUrl: p.imageUrl || p.url || '/placeholder.svg',
            altText: p.alt_text || p.description || 'Image',
          }))
        )
      } else {
        setSlides(getFallbackImages(4))
      }

      setIsLoading(false)
    }

    loadSlides()
  }, [customSlides, photos])

  // Autoplay function
  useEffect(() => {
    if (autoplaySpeed <= 0 || slides.length <= 1) return

    const startTimer = () => {
      if (timerRef.current) clearInterval(timerRef.current)

      timerRef.current = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % slides.length)
      }, autoplaySpeed)
    }

    startTimer()

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [autoplaySpeed, slides.length, currentSlide])

  // Navigation functions
  const goToSlide = (index: number) => {
    if (timerRef.current) clearInterval(timerRef.current)
    setCurrentSlide(index)
  }

  const goToPrev = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)
  }

  const goToNext = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setCurrentSlide((prev) => (prev + 1) % slides.length)
  }

  // Loading state
  if (isLoading) {
    return (
      <div
        className={`page-banner ${aspectRatio} bg-gray-200 flex items-center justify-center ${className}`}
      >
        <p className="text-gray-500">Loading banner...</p>
      </div>
    )
  }

  // No slides state
  if (slides.length === 0) {
    return (
      <div
        className={`page-banner ${aspectRatio} bg-gray-200 flex items-center justify-center ${className}`}
      >
        <p className="text-gray-500">No banner images available</p>
      </div>
    )
  }

  return (
    <div
      className={`page-banner relative ${aspectRatio} bg-gray-200 overflow-hidden ${className}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Slides */}
      {slides.map((slide, index) => (
        <div
          key={index}
          className={`absolute inset-0 transition-opacity duration-500 ${
            index === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <Image
            src={slide.imageUrl}
            alt={slide.altText}
            fill
            className="object-cover"
            priority={index === 0}
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

          {/* Caption */}
          {(slide.title || slide.subtitle) && (
            <div className="absolute bottom-0 left-0 right-0 p-4 md:p-4 text-white">
              {slide.title && <h2 className="text-xl md:text-3xl font-bold">{slide.title}</h2>}
              {slide.subtitle && <p className="mt-2 text-sm md:text-base">{slide.subtitle}</p>}
            </div>
          )}
        </div>
      ))}

      {/* Control buttons */}
      {showControls && slides.length > 1 && (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/20 hover:bg-black/40 text-white rounded-full h-8 w-8 p-1.5"
            onClick={goToPrev}
            aria-label="Previous slide"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/20 hover:bg-black/40 text-white rounded-full h-8 w-8 p-1.5"
            onClick={goToNext}
            aria-label="Next slide"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </>
      )}

      {/* Indicators */}
      {showIndicators && slides.length > 1 && (
        <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
          {slides.map((_, index) => (
            <button
              key={index}
              className={`h-2 rounded-full transition-all ${
                index === currentSlide ? 'w-6 bg-white' : 'w-2 bg-white/50'
              }`}
              onClick={() => goToSlide(index)}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
