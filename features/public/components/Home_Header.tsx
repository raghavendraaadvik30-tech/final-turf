"use client";

import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';

export default function Home_Header() {
    const { isLoaded, isSignedIn, user } = useUser();
    const name = user?.firstName ?? user?.username ?? 'Player';

    return (
        <header className="home-header">
            <div className="home-header__inner">
                <Link href="/" className="home-header__brand" aria-label="GameSpot Home">
                    <img
                        src="/logo.jpeg"
                        alt="GameSpot"
                        className="home-header__logo"
                    />
                </Link>

                <nav className="home-header__nav" aria-label="Main navigation">
                    <Link className="is-active" href="/#home">
                        Home
                    </Link>

                    <Link href="/#images">
                        Images
                    </Link>

                    <Link href="/#reviews">
                        Review
                    </Link>

                    <Link href="/#contact">
                        Contact
                    </Link>
                </nav>

                <div className="home-header__actions">
                    {isLoaded && isSignedIn ? (
                        <>
                            <span className="home-header__welcome">
                                Welcome, {name} 👋
                            </span>

                            <Link className="home-header__start" href="/dashboard">
                                Dashboard
                            </Link>

                            <UserButton />
                        </>
                    ) : (
                        // Default (and while Clerk is still loading): show the auth
                        // links so Login / Get Started are never missing for guests.
                        <>
                            <Link className="home-header__start" href="/sign-up">
                                Get Started
                            </Link>

                            <Link className="home-header__login" href="/sign-in">
                                Login
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
