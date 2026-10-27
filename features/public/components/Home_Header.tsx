"use client";

import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';

export default function Home_Header() {
    const { isLoaded, isSignedIn, user } = useUser();
    const name = user?.firstName ?? user?.username ?? 'Player';

    return (
        <header className="home-header">
            <div className="home-header__inner">
                <Link href="/" className="home-header__brand">
                    <span className="home-header__logo" aria-hidden="true">
                        ◇
                    </span>

                    <span className="home-header__brand-text">
                        <strong>GAMESPOT</strong>
                        <small>PLAY MORE. SCORE MORE.</small>
                    </span>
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
                    {!isLoaded ? null : isSignedIn ? (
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
