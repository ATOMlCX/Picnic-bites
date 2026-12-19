import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckSquare,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageSquareHeart,
  UtensilsCrossed,
} from 'lucide-react';
import { DEFAULT_ORGANISER_SETTINGS, DEFAULT_PUBLIC_SETTINGS } from '../../data/initialData';
import {
  EssentialArrangement,
  FOOD_CATEGORIES,
  FinalMenuItem,
  MenuItem,
  OrganiserSettings,
  PrivateContribution,
  PublicRecommendation,
  PublicSettings,
} from '../../types/picnic';
import {
  ApiError,
  fetchOrganiserDashboard,
  setVotingStatus,
  subscribeStoreUpdates,
} from '../../services/picnicService';
import { OverviewTab, VotingAnalyticsTab } from './OverviewAndAnalytics';
import { MenuManagementTab } from './MenuManagementTab';
import { RecommendationsTab } from './RecommendationsTab';
import {
  EssentialsAndExportsTab,
  FinalMenuPlannerTab,
} from './FinalMenuAndArrangementsTab';

type DashboardTab =
  | 'overview'
  | 'menu'
  | 'recommendations'
  | 'analytics'
  | 'final_menu'
  | 'essentials';

interface OrganiserDashboardProps {
  organiserUsername: string;
  onLogout: () => Promise<void>;
  onSessionExpired: () => void;
  onBackToPublic: () => void;
}

const NAV_ITEMS: { id: DashboardTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'menu', label: 'Menu Management', icon: UtensilsCrossed },
  { id: 'recommendations', label: 'Recommendations', icon: MessageSquareHeart },
  { id: 'analytics', label: 'Voting Analytics', icon: BarChart3 },
  { id: 'final_menu', label: 'Final Menu & Servings', icon: ClipboardList },
  { id: 'essentials', label: 'Essentials & Exports', icon: CheckSquare },
];

export function OrganiserDashboard({
  organiserUsername,
  onLogout,
  onSessionExpired,
  onBackToPublic,
}: OrganiserDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [recommendations, setRecommendations] = useState<PublicRecommendation[]>([]);
  const [contributions, setContributions] = useState<PrivateContribution[]>([]);
  const [finalMenu, setFinalMenu] = useState<FinalMenuItem[]>([]);
  const [arrangements, setArrangements] = useState<EssentialArrangement[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [organiserSettings, setOrganiserSettings] =
    useState<OrganiserSettings>(DEFAULT_ORGANISER_SETTINGS);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await fetchOrganiserDashboard();
      setMenuItems(data.menuItems);
      setRecommendations(data.recommendations);
      setContributions(data.contributions);
      setFinalMenu(data.finalMenu);
      setArrangements(data.arrangements);
      setPublicSettings(data.publicSettings);
      setOrganiserSettings(data.organiserSettings);
      setLoadError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setLoadError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadDashboard();
    const unsub = subscribeStoreUpdates(() => {
      void loadDashboard();
    });
    const timer = window.setInterval(() => {
      void loadDashboard();
    }, 15000);

    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [loadDashboard]);

  const handleToggleVoting = async () => {
    const next = publicSettings.votingStatus === 'open' ? 'closed' : 'open';
    await setVotingStatus(next);
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab);

  return (
    <>
      {/* Main Interactive Dashboard (hidden on print) */}
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col lg:flex-row no-print">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E7E1D8]">
          <div className="h-16 px-6 flex items-center justify-between border-b border-[#E7E1D8]">
            <span className="font-display text-xl font-bold text-[#1C1917]">PicnicBites</span>
          </div>

          <nav aria-label="Organiser sections" className="flex-1 px-3 py-5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B4332] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#E7E1D8] space-y-2">
            <p className="text-xs text-[#57534E] truncate px-2">
              Signed in as <strong className="text-[#1C1917]">{organiserUsername}</strong>
            </p>
            <button
              type="button"
              onClick={onBackToPublic}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#1C1917] hover:bg-[#F3EDE3] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              View Public Site
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#9A3412] hover:bg-[#D95D1E]/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Log Out
            </button>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E7E1D8] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-[#1C1917] lg:hidden">PicnicBites</span>
              <span className="text-[#A8A29E] lg:hidden">/</span>
              <span className="text-[#57534E] hidden lg:inline">Organiser Dashboard /</span>
              <span className="font-semibold text-[#1C1917] truncate">{activeNav?.label}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBackToPublic}
                className="lg:hidden px-3 py-2 rounded-lg border border-[#E7E1D8] bg-white text-xs font-semibold text-[#1C1917] min-h-[38px] cursor-pointer"
              >
                Public Site
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E1D8] bg-white text-xs font-semibold text-[#57534E] hover:text-[#1C1917] min-h-[38px] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          </header>

          {/* Mobile Horizontal Section Switcher */}
          <nav
            aria-label="Organiser dashboard tabs"
            className="lg:hidden flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 bg-white border-b border-[#E7E1D8]"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                    active
                      ? 'bg-[#1B4332] text-white'
                      : 'bg-[#FAF7F2] text-[#57534E] border border-[#E7E1D8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Active Workspace */}
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {loadError && (
              <div
                role="alert"
                className="mb-6 bg-[#D95D1E]/10 border border-[#D95D1E]/30 rounded-xl p-4 text-sm text-[#9A3412]"
              >
                {loadError}
              </div>
            )}

            {loading ? (
              <div className="py-16 flex items-center justify-center gap-3 text-sm text-[#57534E]">
                <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
                <span>Loading organiser workspace...</span>
              </div>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewTab
                    menuItems={menuItems}
                    recommendations={recommendations}
                    contributions={contributions}
                    publicSettings={publicSettings}
                    onToggleVoting={handleToggleVoting}
                  />
                )}
                {activeTab === 'menu' && (
                  <MenuManagementTab
                    menuItems={menuItems}
                    publicSettings={publicSettings}
                    onToggleVoting={handleToggleVoting}
                  />
                )}
                {activeTab === 'recommendations' && (
                  <RecommendationsTab
                    recommendations={recommendations}
                    contributions={contributions}
                  />
                )}
                {activeTab === 'analytics' && (
                  <VotingAnalyticsTab
                    menuItems={menuItems}
                    recommendations={recommendations}
                    publicSettings={publicSettings}
                  />
                )}
                {activeTab === 'final_menu' && (
                  <FinalMenuPlannerTab
                    menuItems={menuItems}
                    recommendations={recommendations}
                    finalMenu={finalMenu}
                    organiserSettings={organiserSettings}
                  />
                )}
                {activeTab === 'essentials' && (
                  <EssentialsAndExportsTab
                    arrangements={arrangements}
                    contributions={contributions}
                    recommendations={recommendations}
                    finalMenu={finalMenu}
                    organiserSettings={organiserSettings}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Print-Only Public-Safe Final Menu Sheet (Zero Private Contributor Names) */}
      <section className="hidden print-only p-8 max-w-3xl mx-auto">
        <div className="border-b-2 border-[#1C1917] pb-4 mb-6">
          <p className="text-xs uppercase tracking-wider text-[#57534E]">PicnicBites Final Menu</p>
          <h1 className="font-display text-3xl font-bold text-[#1C1917] mt-1">
            {organiserSettings.picnicTitle || 'Tuition Group Annual Picnic'}
          </h1>
          <div className="flex flex-wrap gap-4 text-sm text-[#57534E] mt-2">
            {organiserSettings.picnicDate && <span>Date: {organiserSettings.picnicDate}</span>}
            {organiserSettings.picnicLocation && (
              <span>Location: {organiserSettings.picnicLocation}</span>
            )}
            <span>Expected Attendance: {organiserSettings.expectedAttendance} people</span>
          </div>
        </div>

        <div className="space-y-6">
          {FOOD_CATEGORIES.map((category) => {
            const items = finalMenu.filter((f) => f.category === category);
            if (items.length === 0) return null;
            return (
              <div key={category}>
                <h2 className="font-display text-xl font-bold text-[#1C1917] border-b border-[#E7E1D8] pb-1 mb-2">
                  {category}
                </h2>
                <ul className="space-y-1.5 text-sm">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between">
                      <span className="font-medium text-[#1C1917]">{item.foodName}</span>
                      <span className="font-mono text-xs text-[#57534E] tabular-nums">
                        {item.plannedQuantity} servings ·{' '}
                        {item.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Planned'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
