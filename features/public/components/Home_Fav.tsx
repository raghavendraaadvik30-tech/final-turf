
// Image sources that are known to exist: the local hero photo and the two
// Unsplash photos already used by the sport cards (features/public/public.css).
// To add more, drop files in /public/images and extend this list.
const featuredImages = [
    { id: 1, src: "/hero-turf.jpg", alt: "GameSpot turf under floodlights" },
    {
        id: 2,
        src: "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1000&q=80",
        alt: "Cricket pitch ready for play",
    },
    {
        id: 3,
        src: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1000&q=80",
        alt: "Football ground with green turf",
    },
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
