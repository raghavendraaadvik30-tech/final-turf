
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
              colorPrimary: "#A8E600",
              colorBackground: "#FFFFFF",
              colorInput: "#F4FBEA",
              colorInputForeground: "#1F2937",
              colorForeground: "#1F2937",
              colorMutedForeground: "#64748B",
              colorNeutral: "#58A900",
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
