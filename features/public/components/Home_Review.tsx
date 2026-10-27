
"use client";

import { useMemo } from "react";
import type { Review } from "../types/review.types";

interface ReviewsPageProps {
  reviews?: Review[];
}

export default function ReviewsPage({
  reviews = [],
}: ReviewsPageProps) {
  const genuineReviews = useMemo(
    () => reviews.filter((review) => !review.isDemo),
    [reviews]
  );

  const averageRating = useMemo(() => {
    if (genuineReviews.length === 0) return 0;

    const total = genuineReviews.reduce(
      (sum, review) => sum + review.rating,
      0
    );

    return total / genuineReviews.length;
  }, [genuineReviews]);

  return (
    <main id="reviews" className="reviews-page">
      <header className="reviews-heading">
        <span>PLAYER FEEDBACK</span>
        <h1>Reviews &amp; Experiences</h1>
        <p>
          Discover feedback and experiences shared by GameSpot customers.
        </p>
      </header>

      <section
        className="reviews-summary"
        aria-label="Customer review summary"
      >
        <div>
          <strong>
            {genuineReviews.length > 0
              ? averageRating.toFixed(1)
              : "—"}
          </strong>
          <span>Average customer rating</span>
        </div>

        <div>
          <strong>{genuineReviews.length}</strong>
          <span>Published customer reviews</span>
        </div>
      </section>

      {genuineReviews.length === 0 ? (
        <p className="reviews-message" role="status">
          No customer reviews are available yet.
        </p>
      ) : (
        <section
          className="reviews-grid"
          aria-label="Customer reviews"
        >
          {genuineReviews.map((review) => {
            const rating = Math.max(
              0,
              Math.min(5, review.rating)
            );

            return (
              <article className="review-card" key={review.id}>
                <div className="review-card__top">
                  <div className="review-avatar" aria-hidden="true">
                    {review.customerName.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h2>{review.customerName}</h2>
                    <time dateTime={review.createdAt}>
                      {new Date(review.createdAt).toLocaleDateString()}
                    </time>
                  </div>
                </div>

                <div
                  className="review-stars"
                  aria-label={`${rating} out of 5 stars`}
                >
                  {"★".repeat(rating)}
                  <span>{"★".repeat(5 - rating)}</span>
                </div>

                <p>{review.comment}</p>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
