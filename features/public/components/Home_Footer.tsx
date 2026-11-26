import Link from 'next/link';
import Home_ContactInfo from '@/features/public/components/Home_ContactInfo';

export default function Home_Footer() {
    return (
        <footer id="contact" className="gamespot-footer">
            <div className="gamespot-footer__container">
                <div className="gamespot-footer__grid">
                    <div className="gamespot-footer__brand">
                        <Link
                            href="/"
                            className="gamespot-footer__logo-link"
                            aria-label="GameSpot Home"
                        >
                            <img
                                src="/logo.jpeg"
                                alt="GameSpot Logo"
                                className="gamespot-footer__logo-img"
                            />
                        </Link>

                        <p className="gamespot-footer__tagline">
                            Discover your exclusive private turf, enjoy
                            premium playing conditions, and book your
                            preferred time slot effortlessly through our
                            application.
                        </p>

                        <Link
                            href="/faq"
                            className="gamespot-footer__link"
                        >
                            Help &amp; FAQs
                        </Link>
                    </div>

                    <div className="gamespot-footer__contact-section">
                        <h2 className="gamespot-footer__col-title">
                            Contact Us
                        </h2>

                        <Home_ContactInfo />
                    </div>
                </div>

                <div className="gamespot-footer__bottom">
                    <p>
                        © {new Date().getFullYear()} Code Origin.AI
                        Technologies. All rights reserved.
                    </p>
                </div>
            </div>
        </footer>
    );
}
