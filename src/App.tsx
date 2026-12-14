import AuthGate from './auth/AuthGate';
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
import InspectionWorkspace from './features/inspections/InspectionWorkspace';
import DeviceWorkspace from './features/devices/DeviceWorkspace';
import CommercialWorkspace from './features/commercial/CommercialWorkspace';
import ProfitabilityWorkspace from './features/profitability/ProfitabilityWorkspace';
import RecurringWorkspace from './features/recurring/RecurringWorkspace';
import CatalogWorkspace from './features/catalog/CatalogWorkspace';
import PlaybookWorkspace from './features/playbooks/PlaybookWorkspace';
import SafetyWorkspace from './features/safety/SafetyWorkspace';
import CampaignManager from './features/marketing/CampaignManager';
import InventoryDashboard from './features/inventory/InventoryDashboard';
import LiveMap from './features/dispatch/LiveMap';
import QuotesList from './features/finance/QuotesList';
import ErpSyncDashboard from './features/finance/ErpSyncDashboard';
import NpsDashboard from './features/analytics/NpsDashboard';

function App() {

  return (
    <BrowserRouter>
      <AuthGate>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/jobs" element={<JobBoard />} />
          <Route path="/calendar" element={<MasterCalendar />} />
          <Route path="/dispatch" element={<DispatchBoard />} />
          <Route path="/dispatch/live" element={<LiveMap />} />
          <Route path="/dispatch/routing" element={<DispatchRoutingMap />} />
          <Route path="/map" element={<CanvassMap />} />
          <Route path="/sales/territories" element={<TerritoryManager />} />
          <Route path="/sales/dnk" element={<DoNotKnockManager />} />
          <Route path="/sales/agreements" element={<AgreementGenerator />} />
          <Route path="/marketing" element={<CampaignManager />} />
          <Route path="/inventory" element={<InventoryDashboard />} />
          <Route path="/hr" element={<StaffDirectory />} />
          <Route path="/hr/onboarding" element={<OnboardingDashboard />} />
          <Route path="/customers" element={<CustomerDirectory />} />
          <Route path="/callbacks" element={<CallbackWorkspace mode="staff" />} />
          <Route path="/inspections" element={<InspectionWorkspace mode="staff" />} />
          <Route path="/devices" element={<DeviceWorkspace mode="staff" />} />
          <Route path="/commercial" element={<CommercialWorkspace />} />
          <Route path="/profitability" element={<ProfitabilityWorkspace />} />
          <Route path="/recurring" element={<RecurringWorkspace />} />
          <Route path="/catalog" element={<CatalogWorkspace mode="staff" />} />
          <Route path="/playbooks" element={<PlaybookWorkspace mode="staff" />} />
          <Route path="/safety" element={<SafetyWorkspace />} />
          <Route path="/customers/churn-risk" element={<ChurnRiskDashboard />} />
          <Route path="/customers/:id" element={<Customer360 />} />
          <Route path="/finance" element={<FinanceDashboard />} />
          <Route path="/finance/quotes" element={<QuotesList />} />
          <Route path="/finance/erp-sync" element={<ErpSyncDashboard />} />
          <Route path="/chat" element={<LiveChatInbox />} />
          <Route path="/analytics/labor" element={<LaborCostDashboard />} />
          <Route path="/analytics/nps" element={<NpsDashboard />} />
          <Route path="/analytics/reports" element={<ReportBuilder />} />
          <Route path="/dispatch/time" element={<TimeTracker />} />
        </Routes>
      </Layout>
      </AuthGate>
    </BrowserRouter>
  )
}

export default App;
