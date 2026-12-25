export interface GalleryPhoto {
  id: string;
  /** Short descriptive alt text for accessibility. */
  alt: string;
  /** Optional concise caption shown below the image in the lightbox. */
  caption?: string;
  /**
   * Actual SRKR CSI CLUB hackathon/event photograph URL or imported asset.
   * Keep `null` to display a replaceable photo slot until real photos are added.
   */
  image: string | null;
}

/**
 * Centralized gallery data — one unified collection with no year,
 * event, or category groupings.
 *
 * To add actual SRKR CSI CLUB photographs:
 * 1. Place real photos in `src/assets/gallery/` (and import them) or `public/images/gallery/`.
 * 2. Replace `image: null` below with the imported asset or `'/images/gallery/your-photo.jpg'`.
 * 3. Update `alt` (and optional `caption`) accordingly.
 */
export const GALLERY_PHOTOS: readonly GalleryPhoto[] = [
  { id: 'photo-01', alt: 'SRKR CSI CLUB hackathon photograph slot 1', image: null },
  { id: 'photo-02', alt: 'SRKR CSI CLUB hackathon photograph slot 2', image: null },
  { id: 'photo-03', alt: 'SRKR CSI CLUB hackathon photograph slot 3', image: null },
  { id: 'photo-04', alt: 'SRKR CSI CLUB hackathon photograph slot 4', image: null },
  { id: 'photo-05', alt: 'SRKR CSI CLUB hackathon photograph slot 5', image: null },
  { id: 'photo-06', alt: 'SRKR CSI CLUB hackathon photograph slot 6', image: null },
  { id: 'photo-07', alt: 'SRKR CSI CLUB hackathon photograph slot 7', image: null },
  { id: 'photo-08', alt: 'SRKR CSI CLUB hackathon photograph slot 8', image: null },
  { id: 'photo-09', alt: 'SRKR CSI CLUB hackathon photograph slot 9', image: null },
] as const;
