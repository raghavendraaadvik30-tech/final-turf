export const clerkAppearance = {
  variables: {
    colorPrimary: "#c6ff4d",
    colorBackground: "#0a2119",
    colorSurface: "#0a2119",
    // Primary foreground text
    colorForeground: "#f7faf5",
    colorText: "#f7faf5",
    // Secondary muted text
    colorMutedForeground: "#c0cbc4",
    colorTextSecondary: "#c0cbc4",
    colorTextOnPrimaryBackground: "#10200a",
    // Input styling
    colorInput: "#061a14",
    colorInputBackground: "#061a14",
    colorInputForeground: "#f7faf5",
    colorInputText: "#f7faf5",
    // Borders & status
    colorNeutral: "#f7faf5",
    colorBorder: "#1d392c",
    colorNeutralBorder: "#1d392c",
    colorDanger: "#ff6b6b",
    borderRadius: "8px",
    fontFamily: "inherit",
  },
  elements: {
    rootBox: {
      width: "100%",
      maxWidth: "410px",
      margin: "0 auto",
    },
    cardBox: {
      width: "100%",
      boxShadow: "none",
    },
    card: {
      backgroundColor: "#0a2119",
      border: "1px solid #1d392c",
      borderRadius: "12px",
      boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
      color: "#f7faf5",
      padding: "20px 24px",
      gap: "8px",
    },
    header: {
      marginBottom: "8px",
      gap: "3px",
      paddingBottom: "0",
    },
    headerTitle: {
      color: "#f7faf5 !important",
      fontWeight: "800",
      fontSize: "1.25rem",
      letterSpacing: "-0.02em",
      lineHeight: "1.2",
      margin: "0 0 2px 0",
    },
    headerSubtitle: {
      color: "#c0cbc4 !important",
      fontSize: "0.8rem",
      lineHeight: "1.35",
      margin: "0",
    },
    socialButtons: {
      marginBottom: "4px",
      gap: "6px",
    },
    socialButtonsBlockButton: {
      backgroundColor: "#061a14",
      borderColor: "#1d392c",
      color: "#f7faf5 !important",
      borderRadius: "8px",
      height: "36px",
      minHeight: "36px",
      padding: "6px 12px",
      transition: "all 0.15s ease",
      "&:hover": {
        backgroundColor: "#0d2b21",
        borderColor: "#c6ff4d",
        color: "#ffffff !important",
      },
    },
    socialButtonsBlockButtonText: {
      color: "#f7faf5 !important",
      fontWeight: "600",
      fontSize: "0.84rem",
    },
    dividerRow: {
      margin: "8px 0",
    },
    dividerLine: {
      backgroundColor: "#1d392c",
      height: "1px",
    },
    dividerText: {
      color: "#c0cbc4 !important",
      fontSize: "0.72rem",
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      backgroundColor: "#0a2119",
      padding: "0 8px",
    },
    form: {
      gap: "8px",
    },
    formFieldRow: {
      marginBottom: "6px",
      gap: "2px",
    },
    formField: {
      gap: "2px",
    },
    formFieldLabel: {
      color: "#c0cbc4 !important",
      fontWeight: "600",
      fontSize: "0.78rem",
      marginBottom: "2px",
      lineHeight: "1.2",
    },
    formFieldInput: {
      backgroundColor: "#061a14 !important",
      borderColor: "#1d392c !important",
      color: "#f7faf5 !important",
      borderRadius: "8px",
      fontSize: "0.875rem",
      height: "36px",
      minHeight: "36px",
      padding: "6px 12px",
      "&:focus": {
        borderColor: "#c6ff4d !important",
        boxShadow: "0 0 0 1px #c6ff4d !important",
      },
      "&::placeholder": {
        color: "#6b8277 !important",
        fontSize: "0.84rem",
      },
    },
    formFieldInputShowPasswordButton: {
      color: "#c0cbc4 !important",
      "&:hover": {
        color: "#c6ff4d !important",
      },
    },
    formButtonPrimary: {
      backgroundColor: "#c6ff4d !important",
      color: "#10200a !important",
      fontWeight: "800",
      fontSize: "0.875rem",
      borderRadius: "8px",
      height: "38px",
      minHeight: "38px",
      padding: "8px 16px",
      marginTop: "6px",
      letterSpacing: "0.02em",
      transition: "background-color 0.15s ease, transform 0.15s ease",
      "&:hover": {
        backgroundColor: "#b4f535 !important",
      },
      "&:active": {
        transform: "scale(0.99)",
      },
    },
    footer: {
      borderTop: "1px solid #1d392c",
      marginTop: "8px",
      paddingTop: "8px",
      gap: "4px",
    },
    footerAction: {
      margin: "0",
      gap: "4px",
    },
    footerActionText: {
      color: "#c0cbc4 !important",
      fontSize: "0.8rem",
      lineHeight: "1.3",
    },
    footerActionLink: {
      color: "#c6ff4d !important",
      fontWeight: "700",
      fontSize: "0.8rem",
      "&:hover": {
        color: "#d4ff70 !important",
        textDecoration: "underline",
      },
    },
    footerPages: {
      marginTop: "2px",
      padding: "0",
    },
    footerPagesLink: {
      color: "#83958c !important",
      fontSize: "0.68rem",
    },
    identityPreviewText: {
      color: "#f7faf5 !important",
    },
    identityPreviewEditButton: {
      color: "#c6ff4d !important",
    },
    formFieldErrorText: {
      color: "#ff6b6b !important",
      fontSize: "0.78rem",
      marginTop: "2px",
    },
    alert: {
      backgroundColor: "#1c1408",
      borderColor: "#f59e0b",
      color: "#fef3c7",
      padding: "8px 12px",
    },
    alertText: {
      color: "#fef3c7",
      fontSize: "0.8rem",
    },
  },
};


