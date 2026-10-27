const steps = [
    {
        number: "01",
        title: "Discover Pitch",
        description:
            "Explore cricket and football venues to find the right place for your match.",
    },
    {
        number: "02",
        title: "Pick Your Slot",
        description:
            "Choose your preferred venue, date, and available time slot.",
    },
    {
        number: "03",
        title: "Secure Booking",
        description:
            "Review your booking details and complete the required payment.",
    },
    {
        number: "04",
        title: "Turn Up & Play",
        description:
            "Arrive at your scheduled time and enjoy the game with your team.",
    },
];

export default function Home_Steps() {
    return (
        <section className="steps-section">
            <div className="public-container">
                <div className="public-section__heading">
                    <span className="public-section__tag">
                        Simple Four-Step Process
                    </span>

                    <h2>How GameSpot Works</h2>
                </div>

                <div className="steps-grid">
                    {steps.map((step) => (
                        <article className="step-card" key={step.number}>
                            <span className="step-card__number">{step.number}</span>
                            <h3>{step.title}</h3>
                            <p>{step.description}</p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}