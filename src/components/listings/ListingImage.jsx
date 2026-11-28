
import { useEffect, useState } from 'react';

import { CAT_ICON } from '../../lib/domain';

export default function ListingImage({
  listing,
  className = 'listing-image',
}) {
  // Get the first product image URL
  const imageUrl = listing?.productImages?.[0]?.url;

  // Get the icon based on the product category
  const CategoryIcon = CAT_ICON[listing?.cat];

  // Track whether the image failed to load
  const [imageFailed, setImageFailed] = useState(false);

  // Reset the error state when the image URL changes
  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  return (
    <div className={className}>
      {imageUrl && !imageFailed ? (
        <img
          src={imageUrl}
          alt={listing?.name || 'Food product'}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : CategoryIcon ? (
        <CategoryIcon size={34} />
      ) : null}
    </div>
  );
}
