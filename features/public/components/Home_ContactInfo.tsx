
"use client";

import { useEffect, useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";

type Contact = {
  email: string;
  contact_number: string;
  location: string | null;
};

export default function Home_ContactInfo() {
  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch("/api/public/contact", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to fetch contact details");
        }
        return res.json();
      })
      .then((json) => {
        if (active && json?.data) {
          setContact({
            email: json.data.email || "",
            contact_number: json.data.contact_number || "",
            location: json.data.location || null,
          });
        }
      })
      .catch((error) => {
        console.error("Contact API error:", error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) return null;

  if (!contact) return null;

  return (
    <div className="gamespot-footer__contact-box">
      {contact.email && (
        <div className="gamespot-footer__contact-item">
          <Mail size={18} aria-hidden="true" />
          <a href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
        </div>
      )}

      {contact.contact_number && (
        <div className="gamespot-footer__contact-item">
          <Phone size={18} aria-hidden="true" />
          <a href={`tel:${contact.contact_number.replace(/\s/g, "")}`}>
            {contact.contact_number}
          </a>
        </div>
      )}

      {contact.location && (
        <div className="gamespot-footer__contact-item">
          <MapPin size={18} aria-hidden="true" />
          <span>{contact.location}</span>
        </div>
      )}
    </div>
  );
}
