"use client";

import { useEffect, useState } from "react";

export default function ApiDocPage() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Inject Swagger UI CSS
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css";
    document.head.appendChild(link);

    // 2. Inject Swagger UI Bundle JS
    const bundleScript = document.createElement("script");
    bundleScript.src =
      "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js";
    bundleScript.crossOrigin = "anonymous";

    // 3. Inject Standalone Preset JS
    const presetScript = document.createElement("script");
    presetScript.src =
      "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.min.js";
    presetScript.crossOrigin = "anonymous";

    bundleScript.onload = () => {
      presetScript.onload = () => {
        setLoading(false);
        const win = window as any;
        if (win.SwaggerUIBundle) {
          win.SwaggerUIBundle({
            url: "/api/docs",
            dom_id: "#swagger-ui",
            deepLinking: true,
            presets: [
              win.SwaggerUIBundle.presets.apis,
              win.SwaggerUIStandalonePreset,
            ],
            layout: "BaseLayout",
          });
        }
      };
      document.body.appendChild(presetScript);
    };

    document.body.appendChild(bundleScript);

    return () => {
      if (document.head.contains(link)) document.head.removeChild(link);
      if (document.body.contains(bundleScript)) {
        document.body.removeChild(bundleScript);
      }
      if (document.body.contains(presetScript)) {
        document.body.removeChild(presetScript);
      }
    };
  }, []);

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        minHeight: "100vh",
        padding: "20px 0",
      }}
    >
      {loading && (
        <div
          style={{
            textAlign: "center",
            padding: "60px 20px",
            color: "#64748b",
            fontFamily: "sans-serif",
          }}
        >
          <h2 style={{ color: "#16a34a", marginBottom: 8 }}>
            Loading GameSpot API Documentation...
          </h2>
          <p>Scanning @swagger annotations from backend routes</p>
        </div>
      )}
      <div id="swagger-ui" />
    </div>
  );
}

