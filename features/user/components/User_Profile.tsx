
"use client";

import { UserProfile } from "@clerk/nextjs";
import "../user.css";

export default function User_Profile() {
  return (
    <main className="user-profile-page">


      <div className="user-profile-page__content">
        <UserProfile
          routing="hash"
          appearance={{
            variables: {
              colorPrimary: "#c6ff4d",
              colorBackground: "#0a2119",
              colorInputBackground: "#102b20",
              colorInputText: "#ffffff",
              colorText: "#f5f8f6",
              colorTextSecondary: "#aabbb1",
              colorNeutral: "#c6ff4d",
              borderRadius: "12px",
            },
            elements: {
              rootBox: "gamespot-clerk-root",
              cardBox: "gamespot-clerk-card",
              navbar: "gamespot-clerk-navbar",
              navbarButton: "gamespot-clerk-navbar-button",
              pageScrollBox: "gamespot-clerk-page",
              profileSection: "gamespot-clerk-section",
              profileSectionTitle: "gamespot-clerk-section-title",
              profileSectionContent: "gamespot-clerk-section-content",
              formButtonPrimary: "gamespot-clerk-primary-button",
            },
          }}
        />
      </div>
    </main>
  );
}
