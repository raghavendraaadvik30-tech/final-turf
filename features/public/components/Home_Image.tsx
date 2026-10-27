import Link from "next/link";

export default function Home_Image() {
    return (
        <section className="public-section" id="images">
            <div className="public-container">
                <div className="public-section__heading">
                    <span className="public-section__tag">
                        Play Your Favorite Sport
                    </span>

                    <h2>Designed for Serious Play</h2>

                    <p>
                        Enjoy exciting cricket matches and thrilling football games
                        on premium private turf, designed for fun, fitness, and
                        friendly competition.
                    </p>
                </div>

                <div className="sport-grid">
                    <div className="sport-card sport-card--cricket">
                        <div className="sport-card__content">
                            <h3>Cricket Turfs</h3>
                            <span>Explore cricket venues </span>
                        </div>
                    </div>

                    <div className="sport-card sport-card--football">
                        <div className="sport-card__content">
                            <h3>Football Grounds</h3>
                            <span>Explore football venues </span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}