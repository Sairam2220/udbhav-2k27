export interface GalleryPhoto {
  id: string;
  /** Short descriptive alt text for accessibility. */
  alt: string;
  /** Optional concise caption shown below the image in the lightbox. */
  caption?: string;
  /** Actual SRKR CSI CLUB event photograph, full size (used in the lightbox). */
  image: string;
  width: number;
  /** The same photograph, 800px wide, for small screens and grid cards. */
  small: string;
  /** CSS object-position: which part stays visible when a card crops it. */
  focus?: string;
}

const photo = (
  name: string,
  width: number,
  alt: string,
  caption?: string,
  focus?: string,
): GalleryPhoto => ({
  id: name,
  alt,
  caption,
  image: `/images/gallery/${name}.webp`,
  width,
  small: `/images/gallery/${name}-small.webp`,
  focus,
});

/** The six photographs in the "Our Moments" showcase, in display order. */
export const GALLERY_PHOTOS: readonly GalleryPhoto[] = [
  photo(
    "award-ceremony",
    1280,
    "A winning team receives its prize cheque on stage at UDBHAV 2K26",
    "Prize Award Ceremony",
  ),
  photo(
    "project-review",
    1600,
    "Participants present their project workflow on a laptop to a reviewer",
    "Project Review",
  ),
  photo(
    "certificate-presentation",
    1280,
    "A team receives a certificate on stage at UDBHAV 2K26",
    "Certificate Presentation",
  ),
  photo(
    "smart-glasses-prototype",
    1600,
    "A wired smart-glasses prototype in front of its 3D model on a laptop",
    "Smart-Glasses Prototype",
  ),
  photo(
    "hackathon-lab",
    1200,
    "Teams at work in the computer lab during the hackathon",
    "Teams at Work in the Lab",
    "50% 76%",
  ),
  photo(
    "team-mentoring",
    1600,
    "A team works through its project on a laptop with a mentor",
    "Team Mentoring Session",
  ),
];

/** The large group photograph below the grid. */
export const GROUP_PHOTO: GalleryPhoto = photo(
  "group-photo",
  1600,
  "Organisers, faculty and volunteers together at UDBHAV 2K26",
  undefined,
  "50% 68%",
);
