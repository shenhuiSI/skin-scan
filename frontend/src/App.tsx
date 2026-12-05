import { useState } from "react";
import { Capture } from "./pages/Capture";
import { Consent } from "./pages/Consent";
import { ReportView } from "./pages/Report";
import type { Report } from "./types";

export function App() {
  const [consented, setConsented] = useState(false);
  const [report, setReport] = useState<Report | null>(null);

  if (!consented) {
    return (
      <Consent
        onAgree={() => setConsented(true)}
        onDemoReport={(r) => {
          setConsented(true);
          setReport(r);
        }}
      />
    );
  }
  if (report) {
    return (
      <ReportView
        report={report}
        onRetake={() => {
          setReport(null);
        }}
      />
    );
  }
  return (
    <Capture
      onReport={setReport}
      onBack={() => {
        setConsented(false);
        setReport(null);
      }}
    />
  );
}
