  
import Link from 'next/link';
import { Mail, Phone, MapPin } from 'lucide-react';

export default function Home_Footer() {
    const contactEmail =
        process.env.NEXT_PUBLIC_CONTACT_SUPPORT_EMAIL ||
        'support@example.com';

    const contactPhone =
        process.env.NEXT_PUBLIC_CONTACT_SUPPORT_PHONE ||
        '+91 90000 00000';

    const contactLocation =
        process.env.NEXT_PUBLIC_CONTACT_LOCATION ||
        'Chitradurga, Karnataka, India';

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
                                src="/logo.svg"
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

                        <div className="gamespot-footer__contact-box">
                            <div className="gamespot-footer__contact-item">
                                <Mail size={18} aria-hidden="true" />
                                <a href={`mailto:${contactEmail}`}>
                                    {contactEmail}
                                </a>
                            </div>

                            <div className="gamespot-footer__contact-item">
                                <Phone size={18} aria-hidden="true" />
                                <a
                                    href={`tel:${contactPhone.replace(/\s/g, '')}`}
                                >
                                    {contactPhone}
                                </a>
                            </div>

                            <div className="gamespot-footer__contact-item">
                                <MapPin size={18} aria-hidden="true" />
                                <span>{contactLocation}</span>
                            </div>
                        </div>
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
