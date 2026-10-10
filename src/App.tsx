import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Dashboard from './features/dashboard/Dashboard';
import JobBoard from './features/jobs/JobBoard';
import DispatchBoard from './features/dispatch/DispatchBoard';
import CanvassMap from './features/sales/CanvassMap';
import TerritoryManager from './features/sales/TerritoryManager';
import DoNotKnockManager from './features/sales/DoNotKnockManager';
import { AgreementGenerator } from './features/sales/AgreementGenerator';
import StaffDirectory from './features/hr/StaffDirectory';
import CustomerDirectory from './features/customers/CustomerDirectory';
import Customer360 from './features/customers/Customer360';
import ChurnRiskDashboard from './features/customers/ChurnRiskDashboard';
import FinanceDashboard from './features/finance/FinanceDashboard';
import OnboardingDashboard from './features/hr/OnboardingDashboard';
import DispatchRoutingMap from './features/dispatch/DispatchRoutingMap';
import LiveChatInbox from './features/comms/LiveChatInbox';
import { LaborCostDashboard } from './features/analytics/LaborCostDashboard';
import MasterCalendar from './features/dispatch/MasterCalendar';
import ReportBuilder from './features/analytics/ReportBuilder';
import TimeTracker from './features/dispatch/TimeTracker';
import CallbackWorkspace from './features/callbacks/CallbackWorkspace';

function App() {
  useEffect(() => {
    const evtSource = new EventSource('http://localhost:8000/api/events');
    evtSource.addEventListener('sms_received', () => {
      alert('New SMS received!');
    });
    evtSource.addEventListener('tech_updated', (e) => {
      window.dispatchEvent(new CustomEvent('tech_updated', { detail: JSON.parse(e.data) }));
    });
    return () => evtSource.close();
  }, []);

  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/jobs" element={<JobBoard />} />
          <Route path="/calendar" element={<MasterCalendar />} />
          <Route path="/dispatch" element={<DispatchBoard />} />
          <Route path="/dispatch/routing" element={<DispatchRoutingMap />} />
          <Route path="/map" element={<CanvassMap />} />
          <Route path="/sales/territories" element={<TerritoryManager />} />
          <Route path="/sales/dnk" element={<DoNotKnockManager />} />
          <Route path="/sales/agreements" element={<AgreementGenerator />} />
          <Route path="/hr" element={<StaffDirectory />} />
          <Route path="/hr/onboarding" element={<OnboardingDashboard />} />
          <Route path="/customers" element={<CustomerDirectory />} />
          <Route path="/callbacks" element={<CallbackWorkspace mode="staff" />} />
          <Route path="/customers/churn-risk" element={<ChurnRiskDashboard />} />
          <Route path="/customers/:id" element={<Customer360 />} />
          <Route path="/finance" element={<FinanceDashboard />} />
          <Route path="/chat" element={<LiveChatInbox />} />
          <Route path="/analytics/labor" element={<LaborCostDashboard />} />
          <Route path="/analytics/reports" element={<ReportBuilder />} />
          <Route path="/dispatch/time" element={<TimeTracker />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}

export default App;
