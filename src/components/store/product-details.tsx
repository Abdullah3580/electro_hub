'use client'

import { useCallback, useMemo, useState } from 'react'

import type { ProductVariant } from '@/types/db'

import { ProductGallery } from './product-gallery'
import { ProductPurchasePanel, type PurchaseProduct } from './product-purchase-panel'
import type { Lang } from '@/lib/i18n'

interface ProductImageItem {
  url: string
  variantId: string | null
}

export function ProductDetails({
  product,
  variants,
  images,
  lang,
}: {
  product: PurchaseProduct & { description: string | null }
  variants: ProductVariant[]
  images: ProductImageItem[]
  lang: Lang
}) {
  const defaultVariantId =
    variants.find((variant) => variant.is_default)?.id ?? variants[0]?.id ?? null

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    defaultVariantId,
  )
  const [currentImage, setCurrentImage] = useState<string | null>(null)

  const displayedImages = useMemo(() => {
    const variantImages = selectedVariantId
      ? images.filter((image) => image.variantId === selectedVariantId)
      : []

    const generalImages = images.filter((image) => image.variantId === null)

    const selectedImages = variantImages.length > 0 ? variantImages : generalImages

    return selectedImages.map((image) => image.url)
  }, [images, selectedVariantId])

  const handleVariantChange = useCallback(
    (variantId: string | null) => {
      setSelectedVariantId(variantId)

      const variantImages = images.filter((image) => image.variantId === variantId)
      const generalImages = images.filter((image) => image.variantId === null)
      const nextImages = variantImages.length > 0 ? variantImages : generalImages

      setCurrentImage(nextImages[0]?.url ?? null)
    },
    [images],
  )

  const handleImageChange = useCallback((image: string | null) => {
    setCurrentImage(image)
  }, [])

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <ProductGallery
        images={displayedImages}
        name={product.name}
        onImageChange={handleImageChange}
      />

      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">{product.name}</h1>
        <ProductPurchasePanel
          product={product}
          variants={variants}
          image={currentImage ?? displayedImages[0] ?? null}
          lang={lang}
          selectedVariantId={selectedVariantId}
          onVariantChange={handleVariantChange}
        />
        {product.description ? (
          <p className="border-t border-border pt-4 text-sm whitespace-pre-line text-muted-foreground">
            {product.description}
          </p>
        ) : null}
      </div>
    </div>
  )
}

