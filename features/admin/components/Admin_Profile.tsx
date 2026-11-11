"use client";

import { useState } from "react";
import { useUser, useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  User,
  ShieldCheck,
  Trash2,
  LogOut,
  Mail,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Check,
  X,
  Lock,
  Smartphone,
  ShieldAlert,
  Loader2,
  Camera,
  Crown,
} from "lucide-react";
import "@/features/admin/admin.css";
import "@/features/user/profile.css";

export default function Admin_Profile() {
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Avatar upload
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Delete account modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Handle Logout
  const handleLogout = async () => {
    try {
      await signOut({ redirectUrl: "/" });
    } catch (err) {
      console.error("Admin logout failed:", err);
      router.push("/");
    }
  };

  // Start Editing
  const startEditing = () => {
    setFirstName(user?.firstName || "");
    setLastName(user?.lastName || "");
    setUsername(user?.username || "");
    setFeedback(null);
    setIsEditing(true);
  };

  // Cancel Editing
  const cancelEditing = () => {
    setIsEditing(false);
    setFeedback(null);
  };

  // Save Profile Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSaving(true);
    setFeedback(null);

    try {
      await user.update({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        username: username.trim() || undefined,
      });

      setFeedback({
        type: "success",
        message: "Admin profile updated successfully!",
      });
      setIsEditing(false);
    } catch (err: any) {
      console.error("Profile update failed:", err);
      setFeedback({
        type: "error",
        message:
          err?.errors?.[0]?.message ||
          err?.message ||
          "Failed to update profile. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Profile Photo Upload
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploadingPhoto(true);
    setFeedback(null);

    try {
      await user.setProfileImage({ file });
      setFeedback({
        type: "success",
        message: "Admin profile photo updated successfully!",
      });
    } catch (err: any) {
      console.error("Photo upload failed:", err);
      setFeedback({
        type: "error",
        message:
          err?.errors?.[0]?.message ||
          err?.message ||
          "Failed to upload photo.",
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Handle Delete Account
  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch("/api/users/me", {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to delete account");
      }

      await signOut({ redirectUrl: "/" });
    } catch (err: any) {
      console.error("Delete account error:", err);
      setDeleteError(err.message || "An unexpected error occurred");
      setIsDeleting(false);
    }
  };

  // Loading state
  if (!isLoaded) {
    return (
      <main className="gs-profile-page">
        <div className="gs-profile-container" style={{ padding: "80px 20px", justifyContent: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
            <Loader2 className="animate-spin" size={36} color="#58A900" />
            <p style={{ color: "#64748B", fontSize: "15px", fontWeight: 600 }}>Loading admin profile...</p>
          </div>
        </div>
      </main>
    );
  }

  // Not signed in
  if (!isSignedIn || !user) {
    return (
      <main className="gs-profile-page">
        <div className="gs-profile-container" style={{ padding: "60px 20px", justifyContent: "center" }}>
          <div style={{ textAlign: "center", maxWidth: "420px" }}>
            <ShieldAlert size={48} color="#DC2626" style={{ margin: "0 auto 16px" }} />
            <h2 style={{ fontSize: "20px", fontWeight: 700, marginBottom: "8px" }}>Sign In Required</h2>
            <p style={{ color: "#64748B", fontSize: "14px", marginBottom: "20px" }}>
              Please sign in to access the administrator profile.
            </p>
            <button
              type="button"
              className="gs-btn gs-btn-primary"
              onClick={() => router.push("/sign-in")}
            >
              Go to Sign In
            </button>
          </div>
        </div>
      </main>
    );
  }

  const displayName =
    user.fullName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.username ||
    "Administrator";

  const initials = (
    user.firstName?.[0] ||
    user.username?.[0] ||
    "A"
  ).toUpperCase();

  const email = user.primaryEmailAddress?.emailAddress || "Not provided";
  const phone = user.primaryPhoneNumber?.phoneNumber || "Not provided";
  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "N/A";

  const lastSignIn = user.lastSignInAt
    ? new Date(user.lastSignInAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Active session";

  return (
    <main className="gs-profile-page">
      <div className="gs-profile-container">
        {/* Left Sidebar */}
        <aside className="gs-profile-sidebar" aria-label="Admin account navigation">
          <div className="gs-profile-sidebar-header">
            <h2 className="gs-profile-sidebar-title">Admin Account</h2>
            <p className="gs-profile-sidebar-subtitle">Manage administrative profile & security</p>
          </div>

          <nav className="gs-profile-nav" aria-label="Profile tabs">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={`gs-profile-nav-item ${activeTab === "profile" ? "active" : ""}`}
            >
              <User size={18} />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("security")}
              className={`gs-profile-nav-item ${activeTab === "security" ? "active" : ""}`}
            >
              <ShieldCheck size={18} />
              <span>Security</span>
            </button>
          </nav>

          {/* Spacer */}
          <div className="gs-profile-sidebar-spacer" />

          {/* Bottom actions */}
          <div className="gs-profile-sidebar-bottom">
            <hr className="gs-profile-divider" />

            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteModal(true);
              }}
              className="gs-profile-nav-item gs-profile-nav-item--danger"
              aria-label="Delete Account"
            >
              <Trash2 size={18} />
              <span>Delete Account</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="gs-profile-nav-item gs-profile-nav-item--logout"
              aria-label="Sign Out"
            >
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Right Content Area */}
        <section className="gs-profile-main" aria-label="Admin profile content">
          {feedback && (
            <div
              className={
                feedback.type === "success"
                  ? "gs-alert-success"
                  : "gs-alert-error"
              }
              role="status"
            >
              {feedback.type === "success" ? (
                <CheckCircle2 size={18} />
              ) : (
                <AlertTriangle size={18} />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {activeTab === "profile" && (
            <>
              {/* Header */}
              <div className="gs-profile-header">
                <h1 className="gs-profile-title">Admin Profile</h1>
                <p className="gs-profile-subtitle">
                  Manage your administrator credentials and facility details.
                </p>
              </div>

              {/* Hero / Avatar Card */}
              <div className="gs-profile-hero-card">
                <div className="gs-profile-hero-left">
                  <div className="gs-avatar-container">
                    {user.imageUrl ? (
                      <img
                        src={user.imageUrl}
                        alt={displayName}
                        className="gs-avatar-img"
                      />
                    ) : (
                      <span className="gs-avatar-initials">{initials}</span>
                    )}

                    <label
                      htmlFor="admin-photo-input"
                      className="gs-avatar-overlay-btn"
                      title="Update photo"
                    >
                      <Camera size={14} />
                    </label>
                    <input
                      id="admin-photo-input"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      style={{ display: "none" }}
                      disabled={isUploadingPhoto}
                    />
                  </div>

                  <div className="gs-profile-hero-info">
                    <h3 className="gs-profile-hero-name">{displayName}</h3>
                    <p className="gs-profile-hero-email">{email}</p>
                    <div className="gs-profile-badges">
                      <span className="gs-badge gs-badge--admin">
                        <Crown size={12} />
                        Administrator
                      </span>
                      <span className="gs-badge gs-badge--status">
                        <span className="gs-badge-dot" />
                        Active
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  {!isEditing ? (
                    <button
                      type="button"
                      className="gs-btn gs-btn-secondary"
                      onClick={startEditing}
                    >
                      <Pencil size={15} />
                      <span>Edit Profile</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="gs-btn gs-btn-secondary"
                      onClick={cancelEditing}
                      disabled={isSaving}
                    >
                      <X size={15} />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Edit Mode Form vs Display Mode */}
              {isEditing ? (
                <form
                  onSubmit={handleSaveProfile}
                  className="gs-profile-section"
                >
                  <div className="gs-profile-section-header">
                    <h3 className="gs-profile-section-title">
                      Edit Administrator Details
                    </h3>
                  </div>

                  <div className="gs-profile-details-grid">
                    <div className="gs-detail-card">
                      <label className="gs-detail-label">First Name</label>
                      <input
                        type="text"
                        className="gs-detail-input"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Enter first name"
                        disabled={isSaving}
                      />
                    </div>

                    <div className="gs-detail-card">
                      <label className="gs-detail-label">Last Name</label>
                      <input
                        type="text"
                        className="gs-detail-input"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Enter last name"
                        disabled={isSaving}
                      />
                    </div>

                    <div className="gs-detail-card">
                      <label className="gs-detail-label">Username</label>
                      <input
                        type="text"
                        className="gs-detail-input"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Enter username"
                        disabled={isSaving}
                      />
                    </div>

                    <div className="gs-detail-card">
                      <span className="gs-detail-label">Email Address</span>
                      <div className="gs-detail-value">
                        {email}
                        <span className="gs-verified-badge">
                          <CheckCircle2 size={12} />
                          Verified
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: "20px", display: "flex", gap: "12px" }}>
                    <button
                      type="submit"
                      className="gs-btn gs-btn-primary"
                      disabled={isSaving}
                    >
                      {isSaving ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check size={16} />
                          <span>Save Changes</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="gs-btn gs-btn-secondary"
                      onClick={cancelEditing}
                      disabled={isSaving}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="gs-profile-section">
                  <div className="gs-profile-section-header">
                    <h3 className="gs-profile-section-title">
                      Administrator Information
                    </h3>
                  </div>

                  <div className="gs-profile-details-grid">
                    <div className="gs-detail-card">
                      <span className="gs-detail-label">Full Name</span>
                      <span className="gs-detail-value">{displayName}</span>
                    </div>

                    <div className="gs-detail-card">
                      <span className="gs-detail-label">Username</span>
                      <span className="gs-detail-value">
                        {user.username || "Not set"}
                      </span>
                    </div>

                    <div className="gs-detail-card">
                      <span className="gs-detail-label">Email Address</span>
                      <span className="gs-detail-value">
                        {email}
                        {user.primaryEmailAddress?.verification?.status ===
                          "verified" && (
                          <span className="gs-verified-badge">
                            <CheckCircle2 size={12} />
                            Verified
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="gs-detail-card">
                      <span className="gs-detail-label">Phone Number</span>
                      <span className="gs-detail-value">{phone}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Account Details Section */}
              <div className="gs-profile-section">
                <div className="gs-profile-section-header">
                  <h3 className="gs-profile-section-title">
                    Account Details
                  </h3>
                </div>

                <div className="gs-profile-details-grid">
                  <div className="gs-detail-card">
                    <span className="gs-detail-label">System Role</span>
                    <span className="gs-detail-value" style={{ color: "#B45309" }}>
                      Administrator / Turf Owner
                    </span>
                  </div>

                  <div className="gs-detail-card">
                    <span className="gs-detail-label">Account Status</span>
                    <span className="gs-detail-value" style={{ color: "#16A34A" }}>
                      Active & Verified
                    </span>
                  </div>

                  <div className="gs-detail-card">
                    <span className="gs-detail-label">Admin Since</span>
                    <span className="gs-detail-value">{memberSince}</span>
                  </div>

                  <div className="gs-detail-card">
                    <span className="gs-detail-label">Clerk User ID</span>
                    <span
                      className="gs-detail-value"
                      style={{ fontSize: "13px", fontFamily: "monospace", color: "#64748B" }}
                    >
                      {user.id}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "security" && (
            <>
              {/* Header */}
              <div className="gs-profile-header">
                <h1 className="gs-profile-title">Admin Security Settings</h1>
                <p className="gs-profile-subtitle">
                  Review administrative security controls, multi-factor authentication, and sessions.
                </p>
              </div>

              <div className="gs-security-list">
                <div className="gs-security-item">
                  <div className="gs-security-item-left">
                    <div className="gs-security-icon-circle">
                      <Lock size={20} />
                    </div>
                    <div>
                      <h4 className="gs-security-title">
                        Admin Authentication Provider
                      </h4>
                      <p className="gs-security-desc">
                        Secured through Clerk multi-factor authentication
                      </p>
                    </div>
                  </div>
                  <span className="gs-badge gs-badge--admin">Admin Protected</span>
                </div>

                <div className="gs-security-item">
                  <div className="gs-security-item-left">
                    <div className="gs-security-icon-circle">
                      <Smartphone size={20} />
                    </div>
                    <div>
                      <h4 className="gs-security-title">
                        Two-Factor Authentication
                      </h4>
                      <p className="gs-security-desc">
                        {user.twoFactorEnabled
                          ? "2FA is active on your administrative account"
                          : "Recommended for administrator accounts to protect turf operations"}
                      </p>
                    </div>
                  </div>
                  <span
                    className="gs-badge"
                    style={{
                      background: user.twoFactorEnabled ? "#DCFCE7" : "#FEF3C7",
                      color: user.twoFactorEnabled ? "#15803D" : "#B45309",
                    }}
                  >
                    {user.twoFactorEnabled ? "Enabled" : "Recommended"}
                  </span>
                </div>

                <div className="gs-security-item">
                  <div className="gs-security-item-left">
                    <div className="gs-security-icon-circle">
                      <Calendar size={20} />
                    </div>
                    <div>
                      <h4 className="gs-security-title">Last Activity</h4>
                      <p className="gs-security-desc">
                        Last signed in at {lastSignIn}
                      </p>
                    </div>
                  </div>
                  <span className="gs-badge gs-badge--status">Active Session</span>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div
          className="gs-modal-backdrop"
          onClick={() => !isDeleting && setShowDeleteModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="gs-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gs-modal-icon-wrapper">
              <AlertTriangle size={28} />
            </div>

            <h3 className="gs-modal-title">Delete Account?</h3>

            <p className="gs-modal-message">
              Are you sure you want to permanently delete your account? This
              action cannot be undone.
            </p>

            {deleteError && (
              <div className="gs-modal-error" role="alert">
                {deleteError}
              </div>
            )}

            <div className="gs-modal-actions">
              <button
                type="button"
                className="gs-btn gs-btn-secondary"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="gs-btn gs-btn-danger"
                onClick={handleDeleteAccount}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Permanently Delete Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
