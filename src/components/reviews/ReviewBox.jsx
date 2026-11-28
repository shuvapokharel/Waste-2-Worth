
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';

import { useStore, useMe } from '../../store/useStore';
import { fmtDateTime } from '../../lib/domain';

import Stars from '../ui/Stars';
import Button from '../ui/Button';

// Feedback tags available for each transaction type
const TAGS = {
  order: [
    'Fresh food',
    'Good value',
    'Easy pickup',
    'Well packaged',
    'On time',
    'Friendly staff',
  ],

  donation: [
    'Well packaged',
    'Accurate quantity',
    'On time',
    'Easy handover',
    'Friendly staff',
    'Clean and safe',
  ],
};

/*
  Rating and feedback for:
  - A completed order by a customer
  - A collected donation by an organization

  Displays the submitted review if one already exists.
  One review is allowed per person per transaction.
*/
export default function ReviewBox({
  kind,
  refId,
  bizName,
}) {
  const me = useMe();

  const reviews = useStore((s) => s.db.reviews);
  const addReview = useStore((s) => s.addReview);

  // Find the current user's review for this transaction
  const existingReview = reviews.find(
    (review) =>
      review.kind === kind &&
      review.refId === refId &&
      review.fromId === me?.id
  );

  // Review form state
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [tags, setTags] = useState([]);
  const [error, setError] = useState('');

  // Display the submitted review if it exists
  if (existingReview) {
    return (
      <div className="rv">
        <div className="row">
          <b>Your review</b>

          <Stars
            value={existingReview.rating}
            size={15}
          />

          <small className="mut">
            {fmtDateTime(existingReview.ts)}
          </small>
        </div>

        {/* Display selected feedback tags */}
        {!!existingReview.tags.length && (
          <div
            className="row"
            style={{ marginTop: 6 }}
          >
            {existingReview.tags.map((tag) => (
              <span
                key={tag}
                className="tag on"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Display written feedback */}
        {existingReview.text && (
          <p>{existingReview.text}</p>
        )}
      </div>
    );
  }

  // Submit the review
  const submitReview = () => {
    const result = addReview({
      kind,
      refId,
      rating,
      text,
      tags,
    });

    if (result) {
      setError(result);
      toast.error(result);
    } else {
      toast.success('Thanks for your feedback');
    }
  };

  // Add or remove a feedback tag
  const toggleTag = (tag) => {
    setTags((currentTags) =>
      currentTags.includes(tag)
        ? currentTags.filter((item) => item !== tag)
        : [...currentTags, tag]
    );
  };

  return (
    <div className="rv">
      {/* Review heading */}
      <b>
        How was your experience with {bizName}?
      </b>

      {/* Star rating */}
      <div style={{ margin: '6px 0' }}>
        <Stars
          value={rating}
          onChange={(value) => {
            setRating(value);
            setError('');
          }}
        />
      </div>

      {/* Feedback tags */}
      <div
        className="row"
        style={{ marginBottom: 8 }}
      >
        {TAGS[kind].map((tag) => (
          <button
            type="button"
            key={tag}
            className={
              'tag' +
              (tags.includes(tag) ? ' on' : '')
            }
            aria-pressed={tags.includes(tag)}
            onClick={() => toggleTag(tag)}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Optional written feedback */}
      <textarea
        maxLength={500}
        placeholder="Share feedback (optional)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Feedback"
      />

      {/* Character count and submit button */}
      <div
        className="row"
        style={{
          justifyContent: 'space-between',
          marginTop: 6,
        }}
      >
        <small className="mut">
          {text.length}/500
        </small>

        <Button
          icon={Send}
          disabled={!rating}
          onClick={submitReview}
        >
          Submit review
        </Button>
      </div>

      {/* Validation error */}
      {error && (
        <small className="err" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
