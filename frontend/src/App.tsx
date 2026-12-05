import { useEffect, useState } from "react";
import { Capture } from "./pages/Capture";
import { ReportView } from "./pages/Report";
import { Welcome } from "./pages/Welcome";
import type { Report } from "./types";

export function App() {
  const [consented, setConsented] = useState(false);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    return () => {
      if (report?.photoUrl) URL.revokeObjectURL(report.photoUrl);
    };
  }, [report]);

  if (!consented) {
    return (
      <Welcome
        onStart={() => setConsented(true)}
        onDemo={(r) => {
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
          if (report.photoUrl) URL.revokeObjectURL(report.photoUrl);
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
