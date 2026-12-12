import type { AwarenessAlert } from "../types/cyberresolve";
import { CyberAwarenessPage } from "../features/awareness/pages/CyberAwarenessPage";

interface AwarenessPortalProps {
  alerts: AwarenessAlert[];
  userName?: string | null;
  isAuthenticated?: boolean;
  onReportIncident: () => void;
  onBackToHome: () => void;
}

export function AwarenessPortal({
  userName,
  isAuthenticated = false,
  onReportIncident,
  onBackToHome,
}: AwarenessPortalProps) {
  return (
    <CyberAwarenessPage
      userName={userName}
      isAuthenticated={isAuthenticated}
      onReportIncident={onReportIncident}
      onBackToHome={onBackToHome}
    />
  );
}
