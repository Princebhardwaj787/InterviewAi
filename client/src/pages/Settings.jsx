import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Input } from "../components/ui/Input.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { useReduceMotion } from "../animation/useReduceMotion.js";

const ToggleRow = ({ id, label, description, checked, onChange }) => (
  <label
    htmlFor={id}
    className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
  >
    <span>
      <span className="block text-sm font-medium text-white">{label}</span>
      <span className="mt-0.5 block text-xs text-slate-400">{description}</span>
    </span>
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="mt-1 h-4 w-4 accent-indigo-500"
    />
  </label>
);

const Settings = () => {
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [weeklySummary, setWeeklySummary] = useState(
    user?.emailPreferences?.weeklySummary !== false
  );
  const [reviewReminder, setReviewReminder] = useState(
    user?.emailPreferences?.reviewReminder !== false
  );
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsMessage, setPrefsMessage] = useState("");
  const [prefsError, setPrefsError] = useState("");
  const [joinCollegeCode, setJoinCollegeCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinMessage, setJoinMessage] = useState("");
  const [joinError, setJoinError] = useState("");

  const { reduced: reduceEffects, setReduced: setReduceEffects } =
    useReduceMotion();

  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    setEmail(user.email || "");
    setWeeklySummary(user.emailPreferences?.weeklySummary !== false);
    setReviewReminder(user.emailPreferences?.reviewReminder !== false);
  }, [user]);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const response = await api.patch("/auth/profile", {
        name: name.trim(),
        email: email.trim(),
      });
      const updated = response.data?.data?.user;
      if (updated) updateUser(updated);
      setProfileMessage("Profile saved.");
    } catch (err) {
      setProfileError(
        err.response?.data?.message || "Could not save your profile."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePrefsSubmit = async (event) => {
    event.preventDefault();
    setPrefsSaving(true);
    setPrefsMessage("");
    setPrefsError("");
    try {
      const response = await api.patch("/auth/preferences", {
        weeklySummary,
        reviewReminder,
      });
      const updated = response.data?.data?.user;
      if (updated) updateUser(updated);
      setPrefsMessage("Email preferences saved.");
    } catch (err) {
      setPrefsError(
        err.response?.data?.message || "Could not save email preferences."
      );
    } finally {
      setPrefsSaving(false);
    }
  };

  const handleJoinCollegeSubmit = async (event) => {
    event.preventDefault();
    setJoinLoading(true);
    setJoinMessage("");
    setJoinError("");
    try {
      const response = await api.post("/api/org/join", {
        code: joinCollegeCode.trim(),
      });
      const { user: updatedUser, organization } = response.data.data;
      updateUser(updatedUser);
      setJoinMessage(`Joined organization: ${organization?.name || ""}`);
      setJoinCollegeCode("");
    } catch (err) {
      setJoinError(
        err.response?.data?.message || "Could not join college."
      );
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <main className="page-container max-w-page-lg">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Edit your profile and choose which emails you get.
          </p>
        </div>
        <Button variant="outline" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      <form
        onSubmit={handleProfileSubmit}
        className="mb-6 card p-6"
      >
        <h2 className="text-lg font-semibold text-white mb-4">Profile</h2>
        <div className="space-y-4">
          <div>
            <label htmlFor="settings-name" className="label">
              Name
            </label>
            <Input
              id="settings-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
            />
          </div>
          <div>
            <label htmlFor="settings-email" className="label">
              Email
            </label>
            <Input
              id="settings-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>

        {profileMessage && (
          <div className="mt-4">
            <Alert type="success" message={profileMessage} />
          </div>
        )}
        {profileError && (
          <div className="mt-4">
            <Alert
              type="error"
              message={profileError}
              onClose={() => setProfileError("")}
            />
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={profileSaving}
          className="mt-5"
        >
          {profileSaving ? "Saving..." : "Save Profile"}
        </Button>
      </form>

      <form
        onSubmit={handlePrefsSubmit}
        className="card p-6"
      >
        <h2 className="text-lg font-semibold text-white mb-4">Email Preferences</h2>
        <p className="mt-1 text-sm text-slate-400 mb-4">
          Turn off any email you do not want to get.
        </p>

        <div className="mt-4 space-y-3">
          <ToggleRow
            id="pref-weekly"
            label="Weekly progress summary"
            description="A short summary of your interviews and XP each Monday."
            checked={weeklySummary}
            onChange={setWeeklySummary}
          />
          <ToggleRow
            id="pref-review"
            label="Review reminders"
            description="A daily email when you have review cards due."
            checked={reviewReminder}
            onChange={setReviewReminder}
          />
        </div>

        {prefsMessage && (
          <div className="mt-4">
            <Alert type="success" message={prefsMessage} />
          </div>
        )}
        {prefsError && (
          <div className="mt-4">
            <Alert
              type="error"
              message={prefsError}
              onClose={() => setPrefsError("")}
            />
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={prefsSaving}
          className="mt-5"
        >
          {prefsSaving ? "Saving..." : "Save Preferences"}
        </Button>
      </form>

      <form className="card p-6">
        <h2 className="text-lg font-semibold text-white mb-4">
          Motion &amp; accessibility
        </h2>
        <p className="mt-1 text-sm text-slate-400 mb-4">
          Reduce non-essential motion across the app. Honours your OS setting
          and is remembered after refresh.
        </p>

        <div className="mt-4 space-y-3">
          <ToggleRow
            id="pref-reduce-effects"
            label="Reduce effects"
            description="Turn off non-essential animation (hover lifts, card reveals, glowing borders)."
            checked={reduceEffects}
            onChange={setReduceEffects}
          />
        </div>
      </form>

      {user?.role !== "admin" && (
        <Card className="mt-6 p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Join College</h2>
          <p className="mt-1 text-sm text-slate-400 mb-4">
            Enter your college code to join your organization.
          </p>
          {!joinLoading && (
            <form onSubmit={handleJoinCollegeSubmit} className="mb-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="join-college-code"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    College Code
                  </label>
                  <Input
                    id="join-college-code"
                    type="text"
                    value={joinCollegeCode}
                    onChange={(event) => setJoinCollegeCode(event.target.value)}
                    placeholder="e.g. COL123"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={joinLoading}
                >
                  {joinLoading ? "Joining..." : "Join College"}
                </Button>
              </div>
            </form>
          )}
          {joinLoading && (
            <p className="mt-3 text-xs text-slate-500">Joining...</p>
          )}
          {joinMessage && (
            <div className="mt-3">
              <Alert type="success" message={joinMessage} />
            </div>
          )}
          {joinError && (
            <div className="mt-3">
              <Alert
                type="error"
                message={joinError}
                onClose={() => setJoinError("")}
              />
            </div>
          )}
        </Card>
      )}
    </main>
  );
};

export default Settings;
