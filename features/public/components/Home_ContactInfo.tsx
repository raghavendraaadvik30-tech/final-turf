"use client";

import { useEffect, useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";

type Contact = {
  email: string;
  contact_number: string;
  location: string | null;
};

// Admin turf add maadada varege ee default torsutte
const FALLBACK: Contact = {
  email: "support@example.com",
  contact_number: "+91 90000 00000",
  location: "Chitradurga, Karnataka, India",
};

export default function Home_ContactInfo() {
  const [contact, setContact] = useState<Contact>(FALLBACK);

  useEffect(() => {
    let active = true;

    fetch("/api/public/contact", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.data) {
          setContact({
            email: json.data.email || FALLBACK.email,
            contact_number: json.data.contact_number || FALLBACK.contact_number,
            location: json.data.location || FALLBACK.location,
          });
        }
      })
      .catch(() => {
        /* fallback */
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="gamespot-footer__contact-box">
      <div className="gamespot-footer__contact-item">
        <Mail size={18} aria-hidden="true" />
        <a href={`mailto:${contact.email}`}>{contact.email}</a>
      </div>

      <div className="gamespot-footer__contact-item">
        <Phone size={18} aria-hidden="true" />
        <a href={`tel:${contact.contact_number.replace(/\s/g, "")}`}>
          {contact.contact_number}
        </a>
      </div>

      {contact.location && (
        <div className="gamespot-footer__contact-item">
          <MapPin size={18} aria-hidden="true" />
          <span>{contact.location}</span>
        </div>
      )}
    </div>
  );
}

