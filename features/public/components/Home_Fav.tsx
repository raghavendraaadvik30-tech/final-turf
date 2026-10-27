
const featuredImages = [
    { id: 1, src: "/images/featured-1.jpg", alt: "Football turf" },
    { id: 2, src: "/images/featured-2.jpg", alt: "Cricket ground" },
    { id: 3, src: "/images/featured-3.jpg", alt: "Indoor sports court" },
    { id: 4, src: "/images/featured-4.jpg", alt: "Outdoor playing field" },
    { id: 5, src: "/images/featured-5.jpg", alt: "Sports turf" },
];

export default function Home_Fav() {
    return (
        <section className="featured-section">
            <div className="public-container">
                <div className="public-section__heading">
                    <span className="public-section__tag">
                        Find Your Playing Ground
                    </span>

                    <h2>Featured Images</h2>

                    <p>
                        Explore our sports grounds and find inspiration for your next match.
                    </p>
                </div>

                <div className="venue-grid">
                    {featuredImages.map((image) => (
                        <article className="venue-card" key={image.id}>
                            <div className="venue-card__image-wrap">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    className="venue-card__image"
                                    src={image.src}
                                    alt={image.alt}
                                    loading="lazy"
                                />
                            </div>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
