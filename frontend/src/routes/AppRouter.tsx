import { Route, Routes } from 'react-router-dom'
import { CaretakerHomePage } from './CaretakerHomePage'
import { DevUiPage } from './DevUiPage'
import { ApprovalsPage } from '@/features/approvals/ApprovalsPage'
import { CheckInDetailPage } from '@/features/checkins/CheckInDetailPage'
import { CheckInsPage } from '@/features/checkins/CheckInsPage'
import { LoginPage } from './LoginPage'
import { LandingPage } from './LandingPage'
import { PrivacyPolicyPage } from './PrivacyPolicyPage'
import { OrgPickerPage } from './OrgPickerPage'
import { OwnerDashboardPage } from './OwnerDashboardPage'
import { CaretakerMorePage, OwnerMorePage } from './MorePages'
import { StaffPage } from '@/features/staff/StaffPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { CaretakerLayoutRoute, OwnerLayoutRoute } from './ProtectedRoutes'
import { PropertiesListPage } from '@/features/properties/PropertiesListPage'
import { PropertyDetailPage } from '@/features/properties/PropertyDetailPage'
import { PropertyCreatePage, PropertyEditPage } from '@/features/properties/PropertyFormPage'
import { RoomsPage } from '@/features/rooms/RoomsPage'
import { PosterPage } from '@/features/poster/PosterPage'
import { JoinPage } from '@/features/join/JoinPage'
import { BedBoardPage } from '@/features/beds/BedBoardPage'
import { ResidentDetailPage } from '@/features/residents/ResidentDetailPage'
import { ReconcilePage } from '@/features/reconciliation/ReconcilePage'
import { MyCashPage } from '@/features/cash/MyCashPage'
import { DayClosePage } from '@/features/cash/DayClosePage'
import { OwnerCaretakerCashPage, OwnerCashPage } from '@/features/cash/OwnerCashPage'
import { ReceiptPage } from '@/features/receipt/ReceiptPage'
import { ComplaintsPage } from '@/features/complaints/ComplaintsPage'
import { ResidentsPage } from '@/features/residents/ResidentsPage'
import { SignupPage } from './SignupPage'
import { DuesPage } from '@/features/dues/DuesPage'
import { LedgerPage } from '@/features/dues/LedgerPage'
import { ExpensesPage } from '@/features/expenses/ExpensesPage'
import { LogExpensePage } from '@/features/expenses/LogExpensePage'
import { SettlementPage } from '@/features/settlement/SettlementPage'
import { ActivityPage } from '@/features/activity/ActivityPage'
import { SimpleHome } from '@/features/simple/SimpleHome'
import { useSimpleMode } from '@/features/simple/simpleMode'
import { Approvals as SimpleApprovals } from '@/features/simple/flows/Approvals'
import { CollectRent as SimpleCollectRent } from '@/features/simple/flows/CollectRent'
import { Complaint as SimpleComplaint } from '@/features/simple/flows/Complaint'
import { EmptyBeds as SimpleEmptyBeds } from '@/features/simple/flows/EmptyBeds'
import { Expense as SimpleExpense } from '@/features/simple/flows/Expense'
import { Leaving as SimpleLeaving } from '@/features/simple/flows/Leaving'
import { MoneyDue as SimpleMoneyDue } from '@/features/simple/flows/MoneyDue'
import { MyCash as SimpleMyCash } from '@/features/simple/flows/MyCash'
import { TenantCard as SimpleTenantCard } from '@/features/simple/flows/TenantCard'
import { PeopleWaiting as SimplePeopleWaiting } from '@/features/simple/flows/PeopleWaiting'
import { TakeCash as SimpleTakeCash } from '@/features/simple/flows/TakeCash'

function OwnerIndexRoute() {
  const { isSimpleMode } = useSimpleMode()
  return isSimpleMode ? <SimpleHome /> : <OwnerDashboardPage section="Today" />
}

function CaretakerIndexRoute() {
  const { isSimpleMode } = useSimpleMode()
  return isSimpleMode ? <SimpleHome /> : <CaretakerHomePage section="Home" />
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/privacy" element={<PrivacyPolicyPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/select-org" element={<OrgPickerPage />} />
      <Route path="/join/:slug" element={<JoinPage />} />
      <Route path="/receipt/:token" element={<ReceiptPage />} />
      <Route path="/dev/ui" element={<DevUiPage />} />

      <Route path="/owner" element={<OwnerLayoutRoute />}>
        <Route index element={<OwnerIndexRoute />} />
        <Route path="s/beds" element={<SimpleEmptyBeds />} />
        <Route path="s/tenant/:residentId" element={<SimpleTenantCard />} />
        <Route path="s/leaving" element={<SimpleLeaving />} />
        <Route path="s/due" element={<SimpleMoneyDue />} />
        <Route path="s/complaint" element={<SimpleComplaint />} />
        <Route path="s/waiting" element={<SimplePeopleWaiting />} />
        <Route path="s/approvals" element={<SimpleApprovals />} />
        <Route path="s/cash" element={<SimpleTakeCash />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="check-ins" element={<CheckInsPage />} />
        <Route path="complaints" element={<ComplaintsPage />} />
        <Route path="check-ins/:requestId" element={<CheckInDetailPage />} />
        <Route path="properties" element={<PropertiesListPage />} />
        <Route path="properties/new" element={<PropertyCreatePage />} />
        <Route path="properties/:propertyId" element={<PropertyDetailPage />} />
        <Route path="properties/:propertyId/edit" element={<PropertyEditPage />} />
        <Route path="properties/:propertyId/rooms" element={<RoomsPage />} />
        <Route path="properties/:propertyId/beds" element={<BedBoardPage />} />
        <Route path="properties/:propertyId/poster" element={<PosterPage />} />
        <Route path="beds" element={<BedBoardPage />} />
        <Route path="residents" element={<ResidentsPage />} />
        <Route path="residents/:residentId" element={<ResidentDetailPage />} />
        <Route path="money" element={<DuesPage />} />
        <Route path="money/reconcile" element={<ReconcilePage />} />
        <Route path="money/cash" element={<OwnerCashPage />} />
        <Route path="money/cash/:userId" element={<OwnerCaretakerCashPage />} />
        <Route path="residents/:residentId/ledger" element={<LedgerPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="expenses/new" element={<LogExpensePage />} />
        <Route path="residents/:residentId/settlement/:stayId" element={<SettlementPage />} />
        <Route path="more" element={<OwnerMorePage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="/caretaker" element={<CaretakerLayoutRoute />}>
        <Route index element={<CaretakerIndexRoute />} />
        <Route path="s/beds" element={<SimpleEmptyBeds />} />
        <Route path="s/tenant/:residentId" element={<SimpleTenantCard />} />
        <Route path="s/leaving" element={<SimpleLeaving />} />
        <Route path="s/due" element={<SimpleMoneyDue />} />
        <Route path="s/collect" element={<SimpleCollectRent />} />
        <Route path="s/complaint" element={<SimpleComplaint />} />
        <Route path="s/expense" element={<SimpleExpense />} />
        <Route path="s/waiting" element={<SimplePeopleWaiting />} />
        <Route path="s/mycash" element={<SimpleMyCash />} />
        <Route path="beds" element={<BedBoardPage />} />
        <Route path="residents" element={<ResidentsPage />} />
        <Route path="residents/:residentId" element={<ResidentDetailPage />} />
        <Route path="check-ins" element={<CheckInsPage />} />
        <Route path="complaints" element={<ComplaintsPage />} />
        <Route path="check-ins/:requestId" element={<CheckInDetailPage />} />
        <Route path="payments" element={<DuesPage />} />
        <Route path="residents/:residentId/ledger" element={<LedgerPage />} />
        <Route path="residents/:residentId/settlement/:stayId" element={<SettlementPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="expenses/new" element={<LogExpensePage />} />
        <Route path="cash" element={<MyCashPage />} />
        <Route path="day-close" element={<DayClosePage />} />
        <Route path="more" element={<CaretakerMorePage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  )
}
