
"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    CreditCard,
    RefreshCcw,
    ShieldCheck,
    Info,
    CheckCircle2,
    ClipboardList,
    Home,
    FileText,
} from "lucide-react";

import "../user.css";

const termsSections = [
    {
        title: "Booking Policy",
        icon: CalendarDays,
        points: [
            "Bookings are confirmed only after successful payment.",
            "Select the correct date, sport, court and time slot.",
            "Each booking is valid for one hour.",
            "Please arrive on time. Late arrivals will not extend the booked slot.",
            "A booking is valid only for the selected court.",
        ],
    },
    {
        title: "Payment Policy",
        icon: CreditCard,
        points: [
            "You can pay 25% advance or 100% of the booking amount.",
            "For advance payments, the remaining balance must be paid before or at the time of your slot.",
            "Your booking is confirmed after successful payment.",
            "Please keep your payment confirmation for reference.",
        ],
    },
    {
        title: "Cancellation & Refund Policy",
        icon: RefreshCcw,
        points: [
            "You can cancel your booking from the My Bookings page.",
            "Cancellations made at least 12 hours before the booked slot are eligible for a refund.",
            "Cancellations within 12 hours or no-shows may not be eligible for a refund.",
            "Eligible refunds will be processed to the original payment method within 3–7 business days.",
        ],
    },
    {
        title: "Court Rules",
        icon: Home,
        points: [
            "GameSpot offers individual single courts and a combined court option.",
            "The selected court will be reserved for your booking time.",
            "A booked court and time slot will not be available to another customer.",
            "Use the court only for the sport selected during booking.",
            "Follow the safety instructions provided by the venue.",
        ],
    },
    {
        title: "Customer Responsibilities",
        icon: ShieldCheck,
        points: [
            "Maintain cleanliness and keep the turf premises tidy.",
            "Take proper care of the turf, nets and equipment.",
            "Any damage caused to venue property may be chargeable.",
            "Follow instructions given by the venue management team.",
            "Customers are responsible for their personal belongings.",
        ],
    },
    {
        title: "General Terms",
        icon: Info,
        points: [
            "GameSpot may modify or cancel a booking due to maintenance, weather or unforeseen circumstances.",
            "Misuse of the facility or violation of rules may result in suspension of booking privileges.",
            "Customers must provide accurate contact information.",
            "By proceeding with payment, you confirm that you have read and accepted these Terms & Conditions.",
        ],
    },
];

function TermsContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [accepted, setAccepted] = useState(false);

    // Preserve the original booking details URL
    // Only allow same-site relative paths to prevent open redirects
    const rawReturnTo = searchParams.get("returnTo") || "";
    const returnTo = /^\/(?![\/\\])/.test(rawReturnTo)
        ? rawReturnTo
        : "/bookings/details";

    function handleBack() {
        router.push(returnTo);
    }

    function handleContinue() {
        if (!accepted) {
            alert("Please accept the Terms & Conditions to continue.");
            return;
        }

        // Save the customer's agreement
        sessionStorage.setItem("gamespot_terms_accepted", "true");
        sessionStorage.setItem("gamespot_terms_return", returnTo);

        // Return to the same booking details page
        router.push(returnTo);
    }

    return (
        <main className="terms-page">
            <div className="terms-container">

                <button
                    type="button"
                    className="terms-back"
                    onClick={handleBack}
                >
                    <ArrowLeft size={18} />
                    Back to Booking
                </button>

                <section className="terms-intro">
                    <div className="terms-intro-icon">
                        <ClipboardList size={45} />
                    </div>

                    <div>
                        <h1>
                            Terms <span>&amp; Conditions</span>
                        </h1>

                        <p>
                            Please read the following terms and conditions carefully
                            before confirming your GameSpot booking.
                        </p>
                    </div>
                </section>

                <section className="terms-list">
                    {termsSections.map((section, index) => {
                        const Icon = section.icon;

                        return (
                            <article className="terms-card" key={section.title}>
                                <div className="terms-card-heading">
                                    <div className="terms-icon">
                                        <Icon size={34} />
                                    </div>

                                    <div className="terms-card-title">
                                        <span>{index + 1}.</span>
                                        <h2>{section.title}</h2>
                                    </div>
                                </div>

                                <ul>
                                    {section.points.map((point, pointIndex) => (
                                        <li key={pointIndex}>{point}</li>
                                    ))}
                                </ul>
                            </article>
                        );
                    })}
                </section>

                <section className="terms-accept-box">
                    <label className="terms-checkbox">
                        <input
                            type="checkbox"
                            checked={accepted}
                            onChange={(event) =>
                                setAccepted(event.target.checked)
                            }
                        />

                        <span className="terms-checkmark">
                            <CheckCircle2 size={18} />
                        </span>

                        <span>
                            I have read and agree to the{" "}
                            <strong>Terms &amp; Conditions</strong> of GameSpot.
                        </span>
                    </label>

                    <div className="terms-actions">
                        <button
                            type="button"
                            className="terms-back-button"
                            onClick={handleBack}
                        >
                            <ArrowLeft size={17} />
                            Back
                        </button>

                        <button
                            type="button"
                            className="terms-continue-button"
                            disabled={!accepted}
                            onClick={handleContinue}
                        >
                            I Agree &amp; Continue
                            <ArrowRight size={18} />
                        </button>
                    </div>
                </section>

                <p className="terms-footer-note">
                    <FileText size={14} />
                    Please contact GameSpot management if you need clarification
                    about any booking policy.
                </p>

            </div>
        </main>
    );
}

export default function User_TermsConditions() {
    return (
        <Suspense
            fallback={
                <main className="terms-page">
                    <p>Loading Terms &amp; Conditions...</p>
                </main>
            }
        >
            <TermsContent />
        </Suspense>
    );
}
