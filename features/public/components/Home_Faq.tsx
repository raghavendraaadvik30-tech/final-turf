
import { HelpCircle, ChevronDown } from 'lucide-react';

const faqs = [
    {
        q: 'How do I book the private turf?',
        a: 'Download our mobile application, select your preferred date and time, and confirm your booking.',
    },
    {
        q: 'Can I cancel my booking?',
        a: 'Yes, you can cancel your booking at least 12 hours before your scheduled game to qualify for a refund.',
    },
    {
        q: 'How will I receive my refund?',
        a: 'Eligible refunds will be transferred directly to your registered bank account. Processing time may vary.',
    },
    {
        q: 'Can I get a refund if I cancel within 12 hours?',
        a: 'No, cancellations made less than 12 hours before your game are not eligible for a refund.',
    },
];

export default function Home_Faq() {
    return (
        <section className="home-faq">
            <div className="home-faq__container">
                <header className="home-faq__header">
                    <span className="home-faq__eyebrow">
                        Common Inquiries
                    </span>

                    <h1 className="home-faq__title">
                        Frequently Asked Questions
                    </h1>

                    <p className="home-faq__description">
                        Everything you need to know about turf bookings,
                        cancellations, and refunds.
                    </p>
                </header>

                <div className="home-faq__list">
                    {faqs.map((faq, index) => (
                        <details
                            className="home-faq__item"
                            key={faq.q}
                            open={index === 0 ? true : undefined}
                        >
                            <summary className="home-faq__question">
                                <span className="home-faq__question-text">
                                    <HelpCircle
                                        size={20}
                                        className="home-faq__icon"
                                        aria-hidden="true"
                                    />
                                    <span>{faq.q}</span>
                                </span>

                                <ChevronDown
                                    size={20}
                                    className="home-faq__chevron"
                                    aria-hidden="true"
                                />
                            </summary>

                            <div className="home-faq__answer">
                                <p>{faq.a}</p>
                            </div>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}
