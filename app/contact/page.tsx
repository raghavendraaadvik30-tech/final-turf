import Link from "next/link";
import { CalendarDays, Clock, HelpCircle } from "lucide-react";
import Home_Header from "@/features/public/components/Home_Header";
import Home_Footer from "@/features/public/components/Home_Footer";
import Home_ContactInfo from "@/features/public/components/Home_ContactInfo";

export const metadata = {
  title: "Contact Us | GameSpot",
  description:
    "Get in touch with the GameSpot team for bookings, timings and payment help.",
};

export default function ContactPage() {
  return (
    <main className="home-page">
      <Home_Header />

      <section id="contact" className="contact-page">
        <div className="public-container">
          <div className="public-section__heading">
            <span className="public-section__tag">Get In Touch</span>
            <h2>Contact Us</h2>
            <p>
              Questions about bookings, timings or payments? Reach the GameSpot
              team and we&apos;ll help you get on the turf.
            </p>
          </div>

          <div className="contact-grid">
            <article className="contact-card">
              <h3>Reach Us</h3>
              {/* Live details (email / phone / location) when a turf is configured */}
              <Home_ContactInfo />
              <p className="contact-card__note">
                Prefer the app? Sign in to view live slot availability and book
                in a few taps.
              </p>
            </article>

            <article className="contact-card">
              <h3>Good To Know</h3>
              <ul className="contact-points">
                <li>
                  <Clock size={18} aria-hidden="true" />
                  <span>Open daily, early morning to late night.</span>
                </li>
                <li>
                  <CalendarDays size={18} aria-hidden="true" />
                  <span>Book cricket and football slots online in advance.</span>
                </li>
                <li>
                  <HelpCircle size={18} aria-hidden="true" />
                  <span>
                    See answers to common questions in our{" "}
                    <Link href="/faq" className="contact-inline-link">
                      Help &amp; FAQs
                    </Link>
                    .
                  </span>
                </li>
              </ul>

              <div className="contact-cta">
                <Link
                  href="/sign-in?redirect_url=/dashboard"
                  className="home-hero__cta-primary"
                >
                  <CalendarDays size={18} strokeWidth={2.2} aria-hidden="true" />
                  <span>Login to Book</span>
                </Link>
                <Link href="/sign-up" className="contact-secondary-link">
                  New here? Create an account
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      <Home_Footer />
    </main>
  );
}
