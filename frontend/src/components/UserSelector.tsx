const demoUsers = [
  { value: "u-analyst-1", label: "Analyst One", helper: "Default analyst user" },
  { value: "u-analyst-2", label: "Analyst Two", helper: "Second analyst demo user" },
  { value: "u-admin-1", label: "Admin One", helper: "Admin demo user" },
  { value: "__custom__", label: "Custom User ID", helper: "Manually type any x-user-id" }
] as const;

type UserSelectorProps = {
  selectedUserId: string;
  customUserId: string;
  onSelectedUserIdChange: (value: string) => void;
  onCustomUserIdChange: (value: string) => void;
};

export function UserSelector({
  selectedUserId,
  customUserId,
  onSelectedUserIdChange,
  onCustomUserIdChange
}: UserSelectorProps) {
  const isCustom = selectedUserId === "__custom__";

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-ink">Acting User</span>
        <select
          value={selectedUserId}
          onChange={(event) => onSelectedUserIdChange(event.target.value)}
          className="rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm outline-none transition focus:border-ink"
        >
          {demoUsers.map((user) => (
            <option key={user.value} value={user.value}>
              {user.label} - {user.helper}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-ink">Resolved x-user-id</span>
        <input
          value={isCustom ? customUserId : selectedUserId}
          onChange={(event) => onCustomUserIdChange(event.target.value)}
          disabled={!isCustom}
          placeholder="u-analyst-1"
          className="rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm outline-none transition focus:border-ink disabled:cursor-not-allowed disabled:bg-black/[0.03] disabled:text-steel"
        />
      </label>
    </div>
  );
}
