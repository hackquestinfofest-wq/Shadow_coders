import type { RegistryRiskStatus } from "../types/awareness";

interface RiskBadgeProps {
  status: RegistryRiskStatus;
  label: string;
}

export function RiskBadge({ status, label }: RiskBadgeProps) {
  const styles: Record<
    RegistryRiskStatus,
    { container: string; icon: string }
  > = {
    "No Known Reports": {
      container: "bg-surface-subtle text-on-surface border-border",
      icon: "info",
    },
    Caution: {
      container: "bg-warning-light text-on-warning border-warning",
      icon: "warning",
    },
    "Elevated Concern": {
      container: "bg-error-light text-error border-error",
      icon: "gpp_maybe",
    },
    "Official Warning": {
      container: "bg-error text-on-error border-error",
      icon: "verified",
    },
    "Unable to Verify": {
      container: "bg-surface-subtle text-secondary-text border-border",
      icon: "help",
    },
  };

  const current = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-[12px] font-semibold ${current.container}`}
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        {current.icon}
      </span>
      <span>{label}</span>
    </span>
  );
}
