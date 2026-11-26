"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { useUser } from "@clerk/nextjs";

export default function Home_Hero() {
    const { isSignedIn } = useUser();

    return (
        <section id="home" className="home-hero">
            <div className="public-container home-hero__inner">
                <div className="home-hero__content">
                    <h1 className="home-hero__title">
                        YOUR GAME. OUR GROUND.
                        <br />
                        <span>YOUR TIME.</span>
                    </h1>

                    <p className="home-hero__description">
                        Discover your perfect game at GameSpot, your private
                        destination for cricket and football.
                    </p>

                    <p className="home-hero__description">
                        Explore our turf on the website and book your preferred
                        time slot easily through our mobile application.
                    </p>

                    <p className="home-hero__tagline">
                        One Turf. Every Match. Endless Fun.
                    </p>

                    <div className="home-hero__actions">
                        <Link
                            href={isSignedIn ? "/dashboard" : "/sign-in?redirect_url=/dashboard"}
                            className="home-hero__cta-primary"
                        >
                            <CalendarDays size={19} strokeWidth={2.2} aria-hidden="true" />
                            <span>Book a Turf</span>
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}